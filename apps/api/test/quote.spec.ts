import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { createApp } from '../src/app.factory';
import { ensureAdmin } from '../src/admin/ensure-admin';
import { resetDb } from './helpers/db';
import { customerA, customerB, masterA, signedIn } from './helpers/auth';

type Agent = ReturnType<typeof request.agent>;
type Account = { agent: Agent; id: number };

const masterB = { phone: '+998903334455', password: 'parol12345', fullName: 'Bobur Aliyev', role: 'MASTER' };
const admin = { phone: '+998907770000', password: 'admin-parol-1', fullName: 'Admin' };

const QUOTE_INVALID = {
  code: 'QUOTE_INVALID',
  message: "Smeta noto'g'ri: narx 1 000 dan 50 000 000 gacha, 1 000 ga karrali, tavsif 3–300 belgi",
};
const QUOTE_NOT_ALLOWED = { code: 'QUOTE_NOT_ALLOWED', message: "Bu buyurtmaga smeta yuborib bo'lmaydi" };
const QUOTE_REQUIRED = { code: 'QUOTE_REQUIRED', message: 'Avval mijoz smetani tasdiqlashi kerak' };
const QUOTE_NOT_PENDING = { code: 'QUOTE_NOT_PENDING', message: 'Smeta kutilayotgan holatda emas' };

describe('quote', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let chilonzor: number;
  let keySeq = 0;
  const prisma = new PrismaClient();

  async function place(agent: Agent, serviceKey: string, urgent = false): Promise<number> {
    keySeq += 1;
    const res = await agent.post('/api/orders').send({
      serviceKey,
      description: 'Ishni joyida ko‘rish kerak',
      urgent,
      timeSlot: urgent ? 'ASAP' : 'TODAY',
      clientKey: `quote-key-${keySeq}`,
      address: { districtId: chilonzor, street: 'Bunyodkor', house: '12' },
    });
    if (res.status !== 201) throw new Error(`order failed: ${res.status} ${JSON.stringify(res.body)}`);
    return res.body.order.id as number;
  }

  async function approvedMaster(body: typeof masterA): Promise<Account> {
    const account = await signedIn(server, body);
    const res = await account.agent
      .put('/api/master/profile')
      .send({ categories: ['elektr'], districtIds: [chilonzor], about: '' });
    if (res.status !== 200) throw new Error(`profile failed: ${res.status}`);
    await prisma.masterProfile.update({ where: { userId: account.id }, data: { status: 'APPROVED' } });
    return account;
  }

  async function onTheWay(master: Account, customer: Account, serviceKey: string, urgent = false) {
    const orderId = await place(customer.agent, serviceKey, urgent);
    const taken = await master.agent.post(`/api/master/orders/${orderId}/take`);
    if (taken.status !== 200) throw new Error(`take failed: ${taken.status}`);
    const way = await master.agent.post(`/api/master/orders/${orderId}/on-the-way`).send({ etaMinutes: 20 });
    if (way.status !== 200) throw new Error(`on the way failed: ${way.status}`);
    return orderId;
  }

  function sendQuote(master: Account, orderId: number, body: unknown) {
    return master.agent.post(`/api/master/orders/${orderId}/quote`).send(body as object);
  }

  async function adminAgent(): Promise<Agent> {
    await ensureAdmin(prisma, admin);
    const agent = request.agent(server);
    const res = await agent.post('/api/auth/login').send({ phone: admin.phone, password: admin.password });
    if (res.status !== 200) throw new Error(`admin login failed: ${res.status}`);
    return agent;
  }

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    server = app.getHttpServer();
    chilonzor = (await prisma.district.findUniqueOrThrow({ where: { slug: 'chilonzor' } })).id;
  });

  beforeEach(async () => {
    await resetDb(prisma);
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('has no quote on a new order', async () => {
    const customer = await signedIn(server, customerA);
    const orderId = await place(customer.agent, 'elektrLine');
    expect((await customer.agent.get(`/api/orders/${orderId}`)).body.order.quote).toBeNull();
  });

  it('lets the master send a quote on the way and change it until the customer answers', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(masterA);
    const orderId = await onTheWay(master, customer, 'elektrLine');
    const sent = await sendQuote(master, orderId, { amount: 320_000, note: '  Yangi liniya, 12 metr  ' });
    expect(sent.status).toBe(200);
    expect(sent.body.order).toMatchObject({
      status: 'ON_THE_WAY',
      total: 150_000,
      quote: { amount: 320_000, note: 'Yangi liniya, 12 metr', status: 'SENT', sentAt: expect.any(String) },
    });
    const changed = await sendQuote(master, orderId, { amount: 280_000, note: 'Yangi liniya, 10 metr' });
    expect(changed.status).toBe(200);
    expect(changed.body.order.quote).toMatchObject({ amount: 280_000, note: 'Yangi liniya, 10 metr' });
    const seen = await customer.agent.get(`/api/orders/${orderId}`);
    expect(seen.body.order).toMatchObject({
      status: 'ON_THE_WAY',
      total: 150_000,
      quote: { amount: 280_000, note: 'Yangi liniya, 10 metr', status: 'SENT', sentAt: expect.any(String) },
    });
    const adminView = await (await adminAgent()).get(`/api/admin/orders/${orderId}`);
    expect(adminView.body.order.quote).toMatchObject({ amount: 280_000, status: 'SENT' });
    expect(await prisma.orderEvent.count({ where: { orderId } })).toBe(3);
  });

  it('accepts a quote for an on-site order', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(masterA);
    const orderId = await onTheWay(master, customer, 'elektrOther');
    const res = await sendQuote(master, orderId, { amount: 1000, note: 'abc' });
    expect(res.status).toBe(200);
    const edge = await sendQuote(master, orderId, { amount: 50_000_000, note: 'x'.repeat(300) });
    expect(edge.status).toBe(200);
  });

  it('answers a wrong amount or note with QUOTE_INVALID', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(masterA);
    const orderId = await onTheWay(master, customer, 'elektrLine');
    const bodies: unknown[] = [
      { amount: 0, note: 'Liniya' },
      { amount: 500, note: 'Liniya' },
      { amount: 50_001_000, note: 'Liniya' },
      { amount: 120_500, note: 'Liniya' },
      { amount: 1000.5, note: 'Liniya' },
      { amount: '120000', note: 'Liniya' },
      { note: 'Liniya' },
      { amount: 120_000, note: 'ab' },
      { amount: 120_000, note: '   ab   ' },
      { amount: 120_000, note: 'x'.repeat(301) },
      { amount: 120_000, note: 'Liniya\u0000' },
      { amount: 120_000 },
      { amount: 120_000, note: 5 },
    ];
    for (const body of bodies) {
      const res = await sendQuote(master, orderId, body);
      expect(res.status).toBe(400);
      expect(res.body).toEqual(QUOTE_INVALID);
    }
    expect((await prisma.order.findUniqueOrThrow({ where: { id: orderId } })).quoteStatus).toBeNull();
  });

  it('refuses a quote for a fixed price, before the way, after the answer or on a cancelled order', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(masterA);
    const body = { amount: 200_000, note: 'Liniya tortish' };
    const fixed = await onTheWay(master, customer, 'elektrSocket');
    const accepted = await place(customer.agent, 'elektrLine');
    await master.agent.post(`/api/master/orders/${accepted}/take`);
    const approved = await onTheWay(master, customer, 'elektrLine');
    await sendQuote(master, approved, body);
    expect((await customer.agent.post(`/api/orders/${approved}/quote/approve`)).status).toBe(200);
    for (const orderId of [fixed, accepted, approved]) {
      const res = await sendQuote(master, orderId, body);
      expect(res.status).toBe(409);
      expect(res.body).toEqual(QUOTE_NOT_ALLOWED);
    }
    await prisma.order.update({ where: { id: approved }, data: { status: 'IN_PROGRESS' } });
    const second = await approvedMaster(masterB);
    const declinedId = await onTheWay(second, customer, 'elektrLine');
    await sendQuote(second, declinedId, body);
    expect((await customer.agent.post(`/api/orders/${declinedId}/quote/decline`)).status).toBe(200);
    const afterDecline = await sendQuote(second, declinedId, body);
    expect(afterDecline.status).toBe(409);
    expect(afterDecline.body).toEqual(QUOTE_NOT_ALLOWED);
  });

  it("hides another master's order", async () => {
    const customer = await signedIn(server, customerA);
    const a = await approvedMaster(masterA);
    const b = await approvedMaster(masterB);
    const orderId = await onTheWay(a, customer, 'elektrLine');
    const res = await sendQuote(b, orderId, { amount: 200_000, note: 'Liniya tortish' });
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ code: 'NOT_FOUND' });
  });

  it('does not let the master start a FROM or ON_SITE order before the quote is approved', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(masterA);
    for (const serviceKey of ['elektrLine', 'elektrOther']) {
      const orderId = await onTheWay(master, customer, serviceKey);
      const bare = await master.agent.post(`/api/master/orders/${orderId}/start`);
      expect(bare.status).toBe(409);
      expect(bare.body).toEqual(QUOTE_REQUIRED);
      await sendQuote(master, orderId, { amount: 200_000, note: 'Liniya tortish' });
      const pending = await master.agent.post(`/api/master/orders/${orderId}/start`);
      expect(pending.status).toBe(409);
      expect(pending.body).toEqual(QUOTE_REQUIRED);
      expect((await customer.agent.post(`/api/orders/${orderId}/quote/approve`)).status).toBe(200);
      const started = await master.agent.post(`/api/master/orders/${orderId}/start`);
      expect(started.status).toBe(200);
      expect(started.body.order.status).toBe('IN_PROGRESS');
      await prisma.order.update({ where: { id: orderId }, data: { status: 'CONFIRMED' } });
    }
  });

  it('prices the order by the approved quote', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(masterA);
    const orderId = await onTheWay(master, customer, 'elektrLine');
    await sendQuote(master, orderId, { amount: 320_000, note: 'Yangi liniya, 12 metr' });
    const res = await customer.agent.post(`/api/orders/${orderId}/quote/approve`);
    expect(res.status).toBe(200);
    expect(res.body.order).toMatchObject({
      status: 'ON_THE_WAY',
      baseAmount: 320_000,
      surcharge: 0,
      total: 320_000,
      quote: { amount: 320_000, status: 'APPROVED' },
    });
    const masterView = await master.agent.get(`/api/master/orders/${orderId}`);
    expect(masterView.body.order).toMatchObject({ total: 320_000, quote: { status: 'APPROVED' } });
    const again = await customer.agent.post(`/api/orders/${orderId}/quote/approve`);
    expect(again.status).toBe(409);
    expect(again.body).toEqual(QUOTE_NOT_PENDING);
  });

  it('adds the urgent 30% to an approved quote, rounded to 1 000', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(masterA);
    const orderId = await onTheWay(master, customer, 'elektrLine', true);
    await sendQuote(master, orderId, { amount: 155_000, note: 'Yangi liniya' });
    const res = await customer.agent.post(`/api/orders/${orderId}/quote/approve`);
    expect(res.body.order).toMatchObject({ baseAmount: 155_000, surcharge: 47_000, total: 202_000 });
  });

  it('cancels the order when the customer declines and leaves only the inspection fee', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(masterA);
    const orderId = await onTheWay(master, customer, 'elektrLine', true);
    await sendQuote(master, orderId, { amount: 320_000, note: 'Yangi liniya' });
    const res = await customer.agent.post(`/api/orders/${orderId}/quote/decline`);
    expect(res.status).toBe(200);
    expect(res.body.order).toMatchObject({
      status: 'CANCELLED',
      cancelReason: 'Smeta rad etildi',
      baseAmount: 50_000,
      surcharge: 15_000,
      total: 65_000,
      quote: { amount: 320_000, status: 'DECLINED' },
    });
    const last = await prisma.orderEvent.findFirstOrThrow({ where: { orderId }, orderBy: { id: 'desc' } });
    expect(last).toMatchObject({ status: 'CANCELLED', actorId: customer.id, note: 'Smeta rad etildi' });
    const masterView = await master.agent.get(`/api/master/orders/${orderId}`);
    expect(masterView.body.order).toMatchObject({ status: 'CANCELLED', quote: { status: 'DECLINED' } });
    const approve = await customer.agent.post(`/api/orders/${orderId}/quote/approve`);
    expect(approve.status).toBe(409);
    expect(approve.body).toEqual(QUOTE_NOT_PENDING);
  });

  it('answers approve or decline without a pending quote with QUOTE_NOT_PENDING', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(masterA);
    const orderId = await onTheWay(master, customer, 'elektrLine');
    for (const action of ['approve', 'decline']) {
      const res = await customer.agent.post(`/api/orders/${orderId}/quote/${action}`);
      expect(res.status).toBe(409);
      expect(res.body).toEqual(QUOTE_NOT_PENDING);
    }
    await sendQuote(master, orderId, { amount: 200_000, note: 'Liniya tortish' });
    const adminAgentSession = await adminAgent();
    await adminAgentSession
      .post(`/api/admin/orders/${orderId}/cancel`)
      .send({ reason: 'Mijoz qo‘ng‘iroq qildi' });
    for (const action of ['approve', 'decline']) {
      const res = await customer.agent.post(`/api/orders/${orderId}/quote/${action}`);
      expect(res.status).toBe(409);
      expect(res.body).toEqual(QUOTE_NOT_PENDING);
    }
  });

  it("does not let anyone else answer the customer's quote", async () => {
    const customer = await signedIn(server, customerA);
    const other = await signedIn(server, customerB);
    const master = await approvedMaster(masterA);
    const orderId = await onTheWay(master, customer, 'elektrLine');
    await sendQuote(master, orderId, { amount: 200_000, note: 'Liniya tortish' });
    for (const action of ['approve', 'decline']) {
      const res = await other.agent.post(`/api/orders/${orderId}/quote/${action}`);
      expect(res.status).toBe(404);
      expect((await master.agent.post(`/api/orders/${orderId}/quote/${action}`)).status).toBe(403);
    }
    expect((await prisma.order.findUniqueOrThrow({ where: { id: orderId } })).quoteStatus).toBe('SENT');
  });
});
