import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app.factory';
import { PLATFORM_PERCENT, platformFee } from '../src/orders/pricing';
import { resetDb } from './helpers/db';
import { customerA, masterA, signedIn } from './helpers/auth';
import {
  adminAgent,
  approvedMaster,
  chilonzorId,
  confirmedOrder,
  doneOrder,
  finishOrder,
  masterB,
} from './helpers/flow';

const FEE_NOT_APPLICABLE = { code: 'FEE_NOT_APPLICABLE', message: "Bu buyurtmada platforma ulushi yo'q" };

describe('platform fee', () => {
  it('is 15% of the work, rounded to 1 000', () => {
    expect(PLATFORM_PERCENT).toBe(15);
    expect(platformFee(60_000)).toBe(9_000);
    expect(platformFee(78_000)).toBe(12_000);
    expect(platformFee(70_000)).toBe(11_000);
    expect(platformFee(65_000)).toBe(10_000);
    expect(platformFee(0)).toBe(0);
  });
});

describe('fees and earnings', () => {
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
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('stores the fee on confirmation from the work with the urgent surcharge, without materials', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const doneId = await doneOrder(master, customer, chilonzor, { urgent: true, materials: 40_000 });
    expect((await prisma.order.findUniqueOrThrow({ where: { id: doneId } })).platformFee).toBeNull();
    await customer.agent.post(`/api/orders/${doneId}/confirm`);
    const order = await prisma.order.findUniqueOrThrow({ where: { id: doneId } });
    expect(order).toMatchObject({
      baseAmount: 60_000,
      surcharge: 18_000,
      platformFee: 12_000,
      feePaidAt: null,
    });
    const quoted = await confirmedOrder(master, customer, chilonzor, {
      serviceKey: 'elektrLine',
      quote: 320_000,
    });
    expect((await prisma.order.findUniqueOrThrow({ where: { id: quoted } })).platformFee).toBe(48_000);
  });

  it('charges no fee for a warranty order', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const originalId = await confirmedOrder(master, customer, chilonzor);
    const warranty = await customer.agent
      .post(`/api/orders/${originalId}/warranty`)
      .send({ text: 'Yana buzildi' });
    await finishOrder(master, customer, warranty.body.order.id);
    await customer.agent.post(`/api/orders/${warranty.body.order.id}/confirm`);
    const order = await prisma.order.findUniqueOrThrow({ where: { id: warranty.body.order.id } });
    expect(order.platformFee).toBe(0);
  });

  it("lists the master's confirmed work with fees, net and totals", async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const other = await approvedMaster(server, prisma, masterB, chilonzor);
    const first = await confirmedOrder(master, customer, chilonzor, { materials: 40_000 });
    const second = await confirmedOrder(master, customer, chilonzor, { urgent: true });
    await doneOrder(master, customer, chilonzor);
    await confirmedOrder(other, customer, chilonzor);
    await prisma.order.update({ where: { id: first }, data: { feePaidAt: new Date() } });
    const res = await master.agent.get('/api/master/earnings');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      orders: [
        {
          id: second,
          serviceKey: 'elektrSocket',
          confirmedAt: expect.any(String),
          workAmount: 78_000,
          materialsAmount: null,
          platformFee: 12_000,
          net: 66_000,
          feePaid: false,
        },
        {
          id: first,
          serviceKey: 'elektrSocket',
          confirmedAt: expect.any(String),
          workAmount: 60_000,
          materialsAmount: 40_000,
          platformFee: 9_000,
          net: 51_000,
          feePaid: true,
        },
      ],
      totals: { work: 138_000, fees: 21_000, net: 117_000, unpaidFees: 12_000 },
    });
    expect((await customer.agent.get('/api/master/earnings')).status).toBe(403);
  });

  it('shows the admin unpaid fees per master and marks them paid', async () => {
    const customer = await signedIn(server, customerA);
    const a = await approvedMaster(server, prisma, masterA, chilonzor);
    const b = await approvedMaster(server, prisma, masterB, chilonzor);
    const a1 = await confirmedOrder(a, customer, chilonzor);
    const a2 = await confirmedOrder(a, customer, chilonzor, { urgent: true });
    const b1 = await confirmedOrder(b, customer, chilonzor, { serviceKey: 'elektrLine', quote: 320_000 });
    const admin = await adminAgent(server, prisma);
    expect((await admin.get('/api/admin/overview')).body.unpaidFees).toBe(69_000);
    const res = await admin.get('/api/admin/payments?unpaid=1');
    expect(res.status).toBe(200);
    const order = (id: number, workAmount: number, fee: number) => ({
      id,
      serviceKey: expect.any(String),
      confirmedAt: expect.any(String),
      workAmount,
      platformFee: fee,
      feePaidAt: null,
    });
    expect(res.body).toEqual({
      masters: [
        {
          master: { id: b.id, fullName: 'Bobur Aliyev', phone: masterB.phone },
          unpaidTotal: 48_000,
          limit: 300_000,
          blocked: false,
          orders: [order(b1, 320_000, 48_000)],
        },
        {
          master: { id: a.id, fullName: 'Jasur Karimov', phone: masterA.phone },
          unpaidTotal: 21_000,
          limit: 300_000,
          blocked: false,
          orders: [order(a2, 78_000, 12_000), order(a1, 60_000, 9_000)],
        },
      ],
    });
    const paid = await admin.post(`/api/admin/orders/${b1}/fee-paid`);
    expect(paid.status).toBe(200);
    expect(paid.body.order).toEqual({ id: b1, platformFee: 48_000, feePaidAt: expect.any(String) });
    const shown = await admin.get(`/api/admin/orders/${b1}`);
    expect(shown.body.order).toMatchObject({ platformFee: 48_000, feePaidAt: paid.body.order.feePaidAt });
    const unpaidShown = await admin.get(`/api/admin/orders/${a1}`);
    expect(unpaidShown.body.order).toMatchObject({ platformFee: 9_000, feePaidAt: null });
    const twice = await admin.post(`/api/admin/orders/${b1}/fee-paid`);
    expect(twice.status).toBe(200);
    expect(twice.body.order.feePaidAt).toBe(paid.body.order.feePaidAt);
    const after = await admin.get('/api/admin/payments?unpaid=1');
    expect(after.body.masters.map((row: { master: { id: number } }) => row.master.id)).toEqual([a.id]);
    expect((await admin.get('/api/admin/overview')).body.unpaidFees).toBe(21_000);
    const all = await admin.get('/api/admin/payments');
    expect(
      all.body.masters.map((row: { master: { id: number }; unpaidTotal: number }) => row.unpaidTotal),
    ).toEqual([21_000, 0]);
    expect((await a.agent.get('/api/master/earnings')).body.totals.unpaidFees).toBe(21_000);
  });

  it('refuses to mark a fee on an order that is not confirmed or has no fee', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const done = await doneOrder(master, customer, chilonzor);
    const originalId = await confirmedOrder(master, customer, chilonzor);
    const warranty = await customer.agent
      .post(`/api/orders/${originalId}/warranty`)
      .send({ text: 'Yana buzildi' });
    await finishOrder(master, customer, warranty.body.order.id);
    await customer.agent.post(`/api/orders/${warranty.body.order.id}/confirm`);
    const admin = await adminAgent(server, prisma);
    for (const orderId of [done, warranty.body.order.id]) {
      const res = await admin.post(`/api/admin/orders/${orderId}/fee-paid`);
      expect(res.status).toBe(409);
      expect(res.body).toEqual(FEE_NOT_APPLICABLE);
    }
    expect((await admin.post('/api/admin/orders/99999/fee-paid')).status).toBe(404);
    for (const query of ['unpaid=0', 'unpaid=true', 'unpaid=']) {
      expect((await admin.get(`/api/admin/payments?${query}`)).status).toBe(400);
    }
    expect((await customer.agent.get('/api/admin/payments')).status).toBe(403);
  });
});
