import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app.factory';
import { extendFrom, subscriptionView } from '../src/master/subscription';
import { resetDb } from './helpers/db';
import { customerA, masterA, signedIn } from './helpers/auth';
import { DAY, adminAgent, approvedMaster, chilonzorId, confirmedOrder, placeOrder } from './helpers/flow';

const SUBSCRIPTION_REQUIRED = {
  code: 'SUBSCRIPTION_REQUIRED',
  message: "Abonementingiz faol emas. Yangi buyurtmalarni ko'rish uchun abonementni yangilang",
};

describe('subscription helpers', () => {
  const now = new Date('2026-12-24T10:00:00Z');

  it('counts days left and treats a past date as inactive', () => {
    expect(subscriptionView(null, now)).toEqual({ enabled: true, until: null, active: false, daysLeft: 0 });
    expect(subscriptionView(new Date(now.getTime() + 2.5 * DAY), now)).toMatchObject({
      active: true,
      daysLeft: 3,
    });
    expect(subscriptionView(new Date(now.getTime() - DAY), now)).toMatchObject({
      active: false,
      daysLeft: 0,
    });
  });

  it('extends from the old end while it is still running, otherwise from now', () => {
    const running = new Date(now.getTime() + 5 * DAY);
    expect(extendFrom(running, now)).toEqual({
      startsAt: running,
      endsAt: new Date(running.getTime() + 30 * DAY),
    });
    const past = new Date(now.getTime() - 5 * DAY);
    expect(extendFrom(past, now)).toEqual({ startsAt: now, endsAt: new Date(now.getTime() + 30 * DAY) });
  });
});

describe('master subscription', () => {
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

  async function expire(userId: number) {
    await prisma.masterProfile.update({
      where: { userId },
      data: { subscribedUntil: new Date(Date.now() - DAY) },
    });
  }

  it('hides new orders and refuses to take one without a subscription', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    await expire(master.id);
    const orderId = await placeOrder(customer.agent, chilonzor);
    const list = await master.agent.get('/api/master/orders/available');
    expect(list.status).toBe(200);
    expect(list.body.orders).toEqual([]);
    const take = await master.agent.post(`/api/master/orders/${orderId}/take`);
    expect(take.status).toBe(409);
    expect(take.body).toEqual(SUBSCRIPTION_REQUIRED);
    const profile = await master.agent.get('/api/master/profile');
    expect(profile.body.profile.subscription).toMatchObject({ active: false, daysLeft: 0 });
    expect(profile.body.profile).not.toHaveProperty('debt');
    expect(profile.body.profile).not.toHaveProperty('payoutCard');
  });

  it('lets the admin add a month, which opens new orders, and stacks the next month', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    await prisma.masterProfile.update({ where: { userId: master.id }, data: { subscribedUntil: null } });
    await placeOrder(customer.agent, chilonzor);
    const admin = await adminAgent(server, prisma);

    const first = await admin.post(`/api/admin/masters/${master.id}/subscription`).send({ amount: 100_000 });
    expect(first.status).toBe(200);
    expect(first.body.master.subscription).toMatchObject({ active: true, daysLeft: 30 });
    expect(first.body.master.payments).toHaveLength(1);
    expect(first.body.master.payments[0]).toMatchObject({ amount: 100_000, createdBy: 'Admin' });
    expect((await master.agent.get('/api/master/orders/available')).body.orders).toHaveLength(1);

    const second = await admin.post(`/api/admin/masters/${master.id}/subscription`).send({ amount: 0 });
    expect(second.status).toBe(200);
    const [latest, earlier] = second.body.master.payments;
    expect(latest.startsAt).toBe(earlier.endsAt);
    expect(new Date(latest.endsAt).getTime() - new Date(earlier.endsAt).getTime()).toBe(30 * DAY);
    expect(second.body.master.subscription.daysLeft).toBe(60);

    const detail = await admin.get(`/api/admin/masters/${master.id}`);
    expect(detail.body.master.payments).toHaveLength(2);
    const list = await admin.get('/api/admin/masters');
    expect(list.body.masters[0].subscription.active).toBe(true);
    const payments = await admin.get('/api/admin/payments');
    expect(payments.status).toBe(200);
    expect(payments.body.monthTotal).toBe(100_000);
    expect(payments.body.payments).toHaveLength(2);
    expect(payments.body.payments[1].master).toMatchObject({ id: master.id, fullName: masterA.fullName });
    const overview = await admin.get('/api/admin/overview');
    expect(overview.body.activeSubscriptions).toBe(1);
    expect(overview.body).not.toHaveProperty('unpaidFees');
  });

  it.each([[-1], [1.5], ['100000'], [10_000_001], [null]])('refuses amount %p', async (amount) => {
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const admin = await adminAgent(server, prisma);
    const res = await admin.post(`/api/admin/masters/${master.id}/subscription`).send({ amount });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      code: 'SUBSCRIPTION_AMOUNT_INVALID',
      message: 'Summani yozing: 0 dan 10 000 000 gacha',
    });
  });

  it('answers 404 for a user that is not a master', async () => {
    const customer = await signedIn(server, customerA);
    const admin = await adminAgent(server, prisma);
    const res = await admin.post(`/api/admin/masters/${customer.id}/subscription`).send({ amount: 1 });
    expect(res.status).toBe(404);
  });

  it('lets a master finish an order taken before the subscription ended', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await placeOrder(customer.agent, chilonzor);
    expect((await master.agent.post(`/api/master/orders/${orderId}/take`)).status).toBe(200);
    await expire(master.id);
    const res = await master.agent.post(`/api/master/orders/${orderId}/finish`).send({ amount: 90_000 });
    expect(res.status).toBe(200);
    expect(res.body.order.status).toBe('DONE_BY_MASTER');
  });

  it('does not let the admin assign a master without a subscription, except a warranty call', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const admin = await adminAgent(server, prisma);
    const confirmed = await confirmedOrder(master, customer, chilonzor);
    await expire(master.id);

    const orderId = await placeOrder(customer.agent, chilonzor);
    const candidates = await admin.get(`/api/admin/orders/${orderId}/candidates`);
    expect(candidates.body.masters[0]).toMatchObject({ id: master.id, subscriptionBlocked: true });
    const assign = await admin.post(`/api/admin/orders/${orderId}/assign`).send({ masterId: master.id });
    expect(assign.status).toBe(409);
    expect(assign.body.code).toBe('MASTER_SUBSCRIPTION_REQUIRED');

    const warranty = await customer.agent
      .post(`/api/orders/${confirmed}/warranty`)
      .send({ text: 'Rozetka yana ishlamayapti' });
    expect(warranty.status).toBe(201);
    const order = await prisma.order.findUniqueOrThrow({ where: { id: warranty.body.order.id } });
    expect(order.masterId).toBe(master.id);
    const finish = await master.agent.post(`/api/master/orders/${order.id}/finish`).send({});
    expect(finish.status).toBe(200);
    const free = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(free).toMatchObject({ status: 'DONE_BY_MASTER', baseAmount: 0, total: 0 });
  });

  it('lets every approved master work while the subscription is switched off', async () => {
    process.env.SUBSCRIPTION_ENABLED = '0';
    try {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(server, prisma, masterA, chilonzor);
      await expire(master.id);
      const orderId = await placeOrder(customer.agent, chilonzor);
      const list = await master.agent.get('/api/master/orders/available');
      expect(list.body.orders.map((order: { id: number }) => order.id)).toEqual([orderId]);
      const profile = await master.agent.get('/api/master/profile');
      expect(profile.body.profile.subscription).toMatchObject({ enabled: false, active: false });

      const admin = await adminAgent(server, prisma);
      expect((await admin.get('/api/admin/overview')).body.subscriptionEnabled).toBe(false);
      const candidates = await admin.get(`/api/admin/orders/${orderId}/candidates`);
      expect(candidates.body.masters[0]).toMatchObject({ id: master.id, subscriptionBlocked: false });

      const take = await master.agent.post(`/api/master/orders/${orderId}/take`);
      expect(take.status).toBe(200);
    } finally {
      process.env.SUBSCRIPTION_ENABLED = '1';
    }
  });

  it('lists the master earnings without any platform fee', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    await confirmedOrder(master, customer, chilonzor, { quote: 120_000, materials: 30_000 });
    const res = await master.agent.get('/api/master/earnings');
    expect(res.status).toBe(200);
    expect(res.body.totals).toEqual({ work: 120_000 });
    expect(res.body.orders[0]).toEqual(
      expect.objectContaining({ workAmount: 120_000, materialsAmount: 30_000 }),
    );
    expect(res.body.orders[0]).not.toHaveProperty('platformFee');
    const stored = await prisma.order.findFirstOrThrow({ where: { masterId: master.id } });
    expect(stored.platformFee).toBeNull();
  });
});

describe('priceless orders', () => {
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

  it('requires the job price when finishing, for every kind of service', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await placeOrder(customer.agent, chilonzor, 'elektrSocket');
    await master.agent.post(`/api/master/orders/${orderId}/take`);
    const res = await master.agent.post(`/api/master/orders/${orderId}/finish`).send({});
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('QUOTE_INVALID');
  });

  it('shows the customer no price until the master names it, and no payment method', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await placeOrder(customer.agent, chilonzor, 'elektrSocket', true);
    const before = await customer.agent.get(`/api/orders/${orderId}`);
    expect(before.body.order.finalPrice).toBeNull();
    for (const key of ['total', 'baseAmount', 'surcharge', 'priceKind', 'quote', 'paymentMethod']) {
      expect(before.body.order).not.toHaveProperty(key);
    }
    const stored = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(stored.surcharge).toBe(0);

    const available = await master.agent.get('/api/master/orders/available');
    expect(available.body.orders[0]).not.toHaveProperty('total');

    await master.agent.post(`/api/master/orders/${orderId}/take`);
    await master.agent.post(`/api/master/orders/${orderId}/finish`).send({ amount: 85_000 });
    const after = await customer.agent.get(`/api/orders/${orderId}`);
    expect(after.body.order.finalPrice).toBe(85_000);
    const list = await customer.agent.get('/api/orders');
    expect(list.body.orders[0].finalPrice).toBe(85_000);
  });

  it('ignores a payment method sent by an old app', async () => {
    const customer = await signedIn(server, customerA);
    const res = await customer.agent.post('/api/orders').send({
      serviceKey: 'elektrSocket',
      description: 'Rozetka ishlamayapti',
      urgent: false,
      timeSlot: 'TODAY',
      clientKey: `pay-${Date.now()}`,
      paymentMethod: 'BITCOIN',
      address: { districtId: chilonzor, street: 'Bunyodkor', house: '12' },
    });
    expect(res.status).toBe(201);
  });

  it('adds the bathroom services to Kafel, before "other"', async () => {
    const res = await signedIn(server, customerA).then((customer) => customer.agent.get('/api/catalog'));
    const kafel = (res.body.services as Array<{ key: string; category: string; priceKind: string }>).filter(
      (service) => service.category === 'kafel',
    );
    expect(kafel.map((service) => service.key)).toEqual([
      'kafelSealant',
      'kafelReplace',
      'kafelGrout',
      'kafelBath',
      'kafelLay',
      'kafelBathtub',
      'kafelSink',
      'kafelToilet',
      'kafelWallToilet',
      'kafelMixer',
      'kafelMirror',
      'kafelOther',
    ]);
    expect(kafel.slice(5, 11).every((service) => service.priceKind === 'ON_SITE')).toBe(true);
  });
});
