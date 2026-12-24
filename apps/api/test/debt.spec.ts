import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app.factory';
import { debtLimit, masterDebt, masterDebts } from '../src/master/debt';
import { resetDb } from './helpers/db';
import { customerA, masterA, signedIn } from './helpers/auth';
import {
  Account,
  adminAgent,
  approvedMaster,
  chilonzorId,
  confirmedOrder,
  doneOrder,
  finishOrder,
  masterB,
  placeOrder,
} from './helpers/flow';

const DEBT_LIMIT_REACHED = {
  code: 'DEBT_LIMIT_REACHED',
  message: "Platforma ulushi bo'yicha qarzingiz chegaradan oshdi. To'lagach yangi buyurtmalar ochiladi",
};
const MASTER_DEBT_LIMIT = {
  code: 'MASTER_DEBT_LIMIT',
  message: 'Ustaning platforma oldidagi qarzi chegaradan oshgan',
};
const ORIGINAL_LIMIT = process.env.MASTER_DEBT_LIMIT;

function setLimit(value: string | undefined): void {
  if (value === undefined) delete process.env.MASTER_DEBT_LIMIT;
  else process.env.MASTER_DEBT_LIMIT = value;
}

describe('debt limit', () => {
  afterEach(() => setLimit(ORIGINAL_LIMIT));

  it('is 300 000 when it is not set', () => {
    setLimit(undefined);
    expect(debtLimit()).toBe(300_000);
  });

  it('reads a positive whole number from MASTER_DEBT_LIMIT', () => {
    setLimit('450000');
    expect(debtLimit()).toBe(450_000);
    setLimit('1');
    expect(debtLimit()).toBe(1);
  });

  it('falls back to 300 000 for anything else', () => {
    for (const value of ['', '0', '-5', '1.5', 'abc', '12abc', ' 500 ', '1e6', '99999999999999999999']) {
      setLimit(value);
      expect(debtLimit()).toBe(300_000);
    }
  });
});

describe('master debt', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let chilonzor: number;
  const prisma = new PrismaClient();

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    server = app.getHttpServer();
    chilonzor = await chilonzorId(prisma);
  });

  beforeEach(async () => {
    await resetDb(prisma);
    setLimit(undefined);
  });

  afterEach(() => setLimit(ORIGINAL_LIMIT));

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  async function available(master: Account): Promise<number[]> {
    const res = await master.agent.get('/api/master/orders/available');
    expect(res.status).toBe(200);
    return res.body.orders.map((order: { id: number }) => order.id);
  }

  it('adds up the unpaid fees of confirmed orders only, per master', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const other = await approvedMaster(server, prisma, masterB, chilonzor);
    expect(await masterDebt(prisma, master.id)).toEqual({ amount: 0, limit: 300_000, blocked: false });
    const paid = await confirmedOrder(master, customer, chilonzor);
    await confirmedOrder(master, customer, chilonzor, { urgent: true });
    await confirmedOrder(master, customer, chilonzor, { serviceKey: 'elektrLine', quote: 320_000 });
    await doneOrder(master, customer, chilonzor);
    await confirmedOrder(other, customer, chilonzor);
    await prisma.order.update({ where: { id: paid }, data: { feePaidAt: new Date() } });
    expect(await masterDebt(prisma, master.id)).toEqual({ amount: 60_000, limit: 300_000, blocked: false });
    setLimit('60001');
    expect(await masterDebt(prisma, master.id)).toEqual({ amount: 60_000, limit: 60_001, blocked: false });
    setLimit('60000');
    expect(await masterDebt(prisma, master.id)).toEqual({ amount: 60_000, limit: 60_000, blocked: true });
    const debts = await masterDebts(prisma, [master.id, other.id, 999]);
    expect([...debts.entries()]).toEqual([
      [master.id, { amount: 60_000, limit: 60_000, blocked: true }],
      [other.id, { amount: 9_000, limit: 60_000, blocked: false }],
      [999, { amount: 0, limit: 60_000, blocked: false }],
    ]);
    expect(await masterDebts(prisma, [])).toEqual(new Map());
  });

  it('shows the debt in the master profile', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const fresh = await master.agent.get('/api/master/profile');
    expect(fresh.body.profile.debt).toEqual({ amount: 0, limit: 300_000, blocked: false });
    await confirmedOrder(master, customer, chilonzor);
    await confirmedOrder(master, customer, chilonzor, { urgent: true });
    const owing = await master.agent.get('/api/master/profile');
    expect(owing.body.profile.debt).toEqual({ amount: 21_000, limit: 300_000, blocked: false });
    setLimit('21000');
    const blocked = await master.agent.get('/api/master/profile');
    expect(blocked.body.profile.debt).toEqual({ amount: 21_000, limit: 21_000, blocked: true });
    const saved = await master.agent.put('/api/master/profile').send({ districtIds: [chilonzor], about: '' });
    expect(saved.body.profile.debt).toEqual({ amount: 21_000, limit: 21_000, blocked: true });
  });

  it('hides new orders from a master over the limit and opens them once the admin marks the fee paid', async () => {
    setLimit('9000');
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const other = await approvedMaster(server, prisma, masterB, chilonzor);
    const done = await doneOrder(master, customer, chilonzor);
    const fresh = await placeOrder(customer.agent, chilonzor);
    expect(await available(master)).toEqual([fresh]);
    await customer.agent.post(`/api/orders/${done}/confirm`);
    expect(await available(master)).toEqual([]);
    expect(await available(other)).toEqual([fresh]);
    const refused = await master.agent.post(`/api/master/orders/${fresh}/take`);
    expect(refused.status).toBe(409);
    expect(refused.body).toEqual(DEBT_LIMIT_REACHED);
    expect(await prisma.order.findUniqueOrThrow({ where: { id: fresh } })).toMatchObject({
      status: 'NEW',
      masterId: null,
    });
    const admin = await adminAgent(server, prisma);
    expect((await admin.post(`/api/admin/orders/${done}/fee-paid`)).status).toBe(200);
    expect(await available(master)).toEqual([fresh]);
    const taken = await master.agent.post(`/api/master/orders/${fresh}/take`);
    expect(taken.status).toBe(200);
    expect(taken.body.order).toMatchObject({ id: fresh, status: 'ACCEPTED' });
  });

  it('lets a master over the limit finish the orders that are already theirs', async () => {
    setLimit('9000');
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const admin = await adminAgent(server, prisma);
    const done = await doneOrder(master, customer, chilonzor);
    const taken = await placeOrder(customer.agent, chilonzor);
    const assigned = await placeOrder(customer.agent, chilonzor);
    const dropped = await placeOrder(customer.agent, chilonzor);
    for (const id of [taken, dropped]) {
      expect((await master.agent.post(`/api/master/orders/${id}/take`)).status).toBe(200);
    }
    const assign = await admin.post(`/api/admin/orders/${assigned}/assign`).send({ masterId: master.id });
    expect(assign.status).toBe(200);
    await customer.agent.post(`/api/orders/${done}/confirm`);
    expect((await master.agent.get('/api/master/profile')).body.profile.debt.blocked).toBe(true);
    const repeat = await master.agent.post(`/api/master/orders/${taken}/take`);
    expect(repeat.status).toBe(200);
    expect((await master.agent.get('/api/master/orders')).body.orders).toHaveLength(4);
    expect((await master.agent.get(`/api/master/orders/${assigned}`)).status).toBe(200);
    const finished = await master.agent.post(`/api/master/orders/${assigned}/finish`).send({});
    expect(finished.status).toBe(200);
    expect(finished.body.order.status).toBe('DONE_BY_MASTER');
    const released = await master.agent
      .post(`/api/master/orders/${dropped}/release`)
      .send({ reason: 'Ulgurmayman' });
    expect(released.status).toBe(204);
    await finishOrder(master, customer, taken, { materials: 10_000 });
    const confirmed = await customer.agent.post(`/api/orders/${taken}/confirm`);
    expect(confirmed.status).toBe(200);
    const earnings = await master.agent.get('/api/master/earnings');
    expect(earnings.status).toBe(200);
    expect(earnings.body.totals.unpaidFees).toBe(18_000);
    const again = await master.agent.post(`/api/master/orders/${dropped}/take`);
    expect(again.status).toBe(409);
    expect(again.body).toEqual(DEBT_LIMIT_REACHED);
  });

  it('flags a candidate over the limit and refuses to assign an order to them', async () => {
    setLimit('12000');
    const customer = await signedIn(server, customerA);
    const owing = await approvedMaster(server, prisma, masterA, chilonzor);
    const clear = await approvedMaster(server, prisma, masterB, chilonzor);
    const debt = await confirmedOrder(owing, customer, chilonzor, { urgent: true });
    await confirmedOrder(clear, customer, chilonzor);
    const orderId = await placeOrder(customer.agent, chilonzor);
    const admin = await adminAgent(server, prisma);
    const candidates = await admin.get(`/api/admin/orders/${orderId}/candidates`);
    expect(candidates.status).toBe(200);
    expect(candidates.body).toEqual({
      masters: [
        { id: clear.id, fullName: masterB.fullName, phone: masterB.phone, active: 0, debtBlocked: false },
        { id: owing.id, fullName: masterA.fullName, phone: masterA.phone, active: 0, debtBlocked: true },
      ],
    });
    const refused = await admin.post(`/api/admin/orders/${orderId}/assign`).send({ masterId: owing.id });
    expect(refused.status).toBe(409);
    expect(refused.body).toEqual(MASTER_DEBT_LIMIT);
    expect(await prisma.order.findUniqueOrThrow({ where: { id: orderId } })).toMatchObject({
      status: 'NEW',
      masterId: null,
    });
    expect(await prisma.orderEvent.count({ where: { orderId, status: 'ACCEPTED' } })).toBe(0);
    expect((await admin.post(`/api/admin/orders/${debt}/fee-paid`)).status).toBe(200);
    const after = await admin.get(`/api/admin/orders/${orderId}/candidates`);
    expect(after.body.masters.map((master: { debtBlocked: boolean }) => master.debtBlocked)).toEqual([
      false,
      false,
    ]);
    const assigned = await admin.post(`/api/admin/orders/${orderId}/assign`).send({ masterId: owing.id });
    expect(assigned.status).toBe(200);
    expect(assigned.body.order).toMatchObject({ status: 'ACCEPTED', master: { id: owing.id } });
  });

  it('still gives a warranty call to the original master when they are over the limit', async () => {
    setLimit('9000');
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const originalId = await confirmedOrder(master, customer, chilonzor);
    expect((await master.agent.get('/api/master/profile')).body.profile.debt.blocked).toBe(true);
    const res = await customer.agent
      .post(`/api/orders/${originalId}/warranty`)
      .send({ text: 'Yana buzildi' });
    expect(res.status).toBe(201);
    const warrantyId = res.body.order.id as number;
    expect(res.body.order).toMatchObject({ status: 'ACCEPTED', warrantyOf: originalId });
    expect((await prisma.order.findUniqueOrThrow({ where: { id: warrantyId } })).masterId).toBe(master.id);
    await finishOrder(master, customer, warrantyId);
    const confirmed = await customer.agent.post(`/api/orders/${warrantyId}/confirm`);
    expect(confirmed.status).toBe(200);
    expect(confirmed.body.order.status).toBe('CONFIRMED');
  });

  it('lets the admin give a returned warranty call back to a master over the limit', async () => {
    setLimit('9000');
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const originalId = await confirmedOrder(master, customer, chilonzor);
    const res = await customer.agent
      .post(`/api/orders/${originalId}/warranty`)
      .send({ text: 'Yana buzildi' });
    const warrantyId = res.body.order.id as number;
    const released = await master.agent
      .post(`/api/master/orders/${warrantyId}/release`)
      .send({ reason: 'Bugun kela olmayman' });
    expect(released.status).toBe(204);
    const admin = await adminAgent(server, prisma);
    const candidates = await admin.get(`/api/admin/orders/${warrantyId}/candidates`);
    expect(candidates.body.masters).toEqual([expect.objectContaining({ id: master.id, debtBlocked: false })]);
    const assigned = await admin.post(`/api/admin/orders/${warrantyId}/assign`).send({ masterId: master.id });
    expect(assigned.status).toBe(200);
    expect(assigned.body.order).toMatchObject({ status: 'ACCEPTED', master: { id: master.id } });
  });

  it('shows the limit and who is over it in the admin payments', async () => {
    setLimit('30000');
    const customer = await signedIn(server, customerA);
    const a = await approvedMaster(server, prisma, masterA, chilonzor);
    const b = await approvedMaster(server, prisma, masterB, chilonzor);
    await confirmedOrder(a, customer, chilonzor);
    await confirmedOrder(a, customer, chilonzor, { urgent: true });
    const big = await confirmedOrder(b, customer, chilonzor, { serviceKey: 'elektrLine', quote: 320_000 });
    const admin = await adminAgent(server, prisma);
    const res = await admin.get('/api/admin/payments?unpaid=1');
    expect(res.status).toBe(200);
    expect(res.body.masters).toEqual([
      {
        master: { id: b.id, fullName: masterB.fullName, phone: masterB.phone },
        unpaidTotal: 48_000,
        limit: 30_000,
        blocked: true,
        orders: [expect.objectContaining({ id: big })],
      },
      {
        master: { id: a.id, fullName: masterA.fullName, phone: masterA.phone },
        unpaidTotal: 21_000,
        limit: 30_000,
        blocked: false,
        orders: [expect.any(Object), expect.any(Object)],
      },
    ]);
    expect((await admin.post(`/api/admin/orders/${big}/fee-paid`)).status).toBe(200);
    const all = await admin.get('/api/admin/payments');
    expect(
      all.body.masters.map((row: { unpaidTotal: number; limit: number; blocked: boolean }) => [
        row.unpaidTotal,
        row.limit,
        row.blocked,
      ]),
    ).toEqual([
      [21_000, 30_000, false],
      [0, 30_000, false],
    ]);
    setLimit('21000');
    const tighter = await admin.get('/api/admin/payments');
    expect(tighter.body.masters.map((row: { blocked: boolean }) => row.blocked)).toEqual([true, false]);
  });
});
