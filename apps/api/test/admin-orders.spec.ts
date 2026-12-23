import { INestApplication } from '@nestjs/common';
import { PrismaClient, ServiceCategory } from '@prisma/client';
import request from 'supertest';
import { createApp } from '../src/app.factory';
import { ensureAdmin } from '../src/admin/ensure-admin';
import { resetDb } from './helpers/db';
import { customerA, customerB, masterA, signedIn } from './helpers/auth';

type Agent = ReturnType<typeof request.agent>;
type Account = { agent: Agent; id: number };

const masterB = { phone: '+998903334455', password: 'parol12345', fullName: 'Bobur Aliyev', role: 'MASTER' };
const masterC = { phone: '+998905556677', password: 'parol12345', fullName: 'Sardor Toshev', role: 'MASTER' };
const masterD = { phone: '+998906667788', password: 'parol12345', fullName: 'Akmal Nazarov', role: 'MASTER' };
const masterE = {
  phone: '+998908889900',
  password: 'parol12345',
  fullName: 'Dilshod Rahimov',
  role: 'MASTER',
};
const admin = { phone: '+998907770000', password: 'admin-parol-1', fullName: 'Admin' };
const MINUTE = 60_000;

const SUMMARY_KEYS = [
  'category',
  'createdAt',
  'customer',
  'districtId',
  'id',
  'master',
  'priceKind',
  'quote',
  'serviceKey',
  'status',
  'timeSlot',
  'total',
  'urgent',
  'visitStart',
  'waitingMinutes',
  'warrantyOf',
].sort();
const MASTER_ORDER_KEYS = [
  'addressText',
  'baseAmount',
  'category',
  'createdAt',
  'customer',
  'description',
  'districtId',
  'etaMinutes',
  'etaSetAt',
  'events',
  'id',
  'latitude',
  'longitude',
  'masterNote',
  'materialsAmount',
  'photos',
  'priceKind',
  'quote',
  'review',
  'serviceKey',
  'status',
  'surcharge',
  'timeSlot',
  'total',
  'urgent',
  'visitStart',
  'warrantyOf',
  'warrantyOrderId',
  'workPhotos',
].sort();

describe('admin orders', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let chilonzor: number;
  let yunusobod: number;
  let keySeq = 0;
  const prisma = new PrismaClient();

  async function adminAgent(): Promise<Account> {
    await ensureAdmin(prisma, admin);
    const agent = request.agent(server);
    const res = await agent.post('/api/auth/login').send({ phone: admin.phone, password: admin.password });
    if (res.status !== 200) throw new Error(`admin login failed: ${res.status}`);
    return { agent, id: res.body.user.id as number };
  }

  async function place(
    agent: Agent,
    extra: Record<string, unknown> = {},
    address: Record<string, unknown> = {},
  ) {
    keySeq += 1;
    const res = await agent.post('/api/orders').send({
      serviceKey: 'elektrSocket',
      description: 'Rozetka kuydi',
      urgent: false,
      timeSlot: 'TODAY',
      clientKey: `admin-key-${keySeq}`,
      address: { districtId: chilonzor, street: 'Bunyodkor', house: '12', ...address },
      ...extra,
    });
    if (res.status !== 201) throw new Error(`order failed: ${res.status} ${JSON.stringify(res.body)}`);
    return res.body.order.id as number;
  }

  async function approvedMaster(
    body: typeof masterA,
    categories: ServiceCategory[] = ['elektr'],
    districtIds: number[] = [chilonzor],
  ): Promise<Account> {
    const account = await signedIn(server, body);
    const res = await account.agent.put('/api/master/profile').send({ districtIds, about: '' });
    if (res.status !== 200) throw new Error(`profile failed: ${res.status}`);
    await prisma.masterProfile.update({
      where: { userId: account.id },
      data: { status: 'APPROVED', categories },
    });
    return account;
  }

  async function age(orderId: number, minutes: number): Promise<void> {
    await prisma.order.update({
      where: { id: orderId },
      data: { createdAt: new Date(Date.now() - minutes * MINUTE) },
    });
  }

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    server = app.getHttpServer();
    chilonzor = (await prisma.district.findUniqueOrThrow({ where: { slug: 'chilonzor' } })).id;
    yunusobod = (await prisma.district.findUniqueOrThrow({ where: { slug: 'yunusobod' } })).id;
  });

  beforeEach(async () => {
    await resetDb(prisma);
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('refuses anonymous callers, customers and masters on every admin route', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(masterA);
    const calls: Array<(agent: Agent | ReturnType<typeof request>) => request.Test> = [
      (a) => a.get('/api/admin/orders'),
      (a) => a.get('/api/admin/orders/1'),
      (a) => a.get('/api/admin/orders/1/candidates'),
      (a) => a.post('/api/admin/orders/1/assign').send({ masterId: master.id }),
      (a) => a.post('/api/admin/orders/1/cancel').send({ reason: 'Sabab bor' }),
      (a) => a.get('/api/admin/services'),
      (a) =>
        a.patch('/api/admin/services/elektrSocket').send({ priceKind: 'FIXED', amount: 1000, active: true }),
      (a) => a.get('/api/admin/users'),
      (a) => a.post(`/api/admin/users/${customer.id}/password`),
    ];
    for (const call of calls) {
      const anonymous = await call(request(server));
      expect(anonymous.status).toBe(401);
      for (const agent of [customer.agent, master.agent]) {
        const res = await call(agent);
        expect(res.status).toBe(403);
        expect(res.body).toMatchObject({ code: 'FORBIDDEN' });
      }
    }
    const service = await prisma.service.findUniqueOrThrow({ where: { key: 'elektrSocket' } });
    expect(service.amount).toBe(60000);
  });

  describe('list and detail', () => {
    it('lists orders with customer and master, waiting new orders first', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      const fresh = await place(customer.agent);
      const taken = await place(customer.agent);
      await master.agent.post(`/api/master/orders/${taken}/take`);
      const oldWaiting = await place(customer.agent);
      const newerWaiting = await place(customer.agent);
      await age(fresh, 5);
      await age(taken, 60);
      await age(oldWaiting, 40);
      await age(newerWaiting, 20);
      const { agent } = await adminAgent();
      const res = await agent.get('/api/admin/orders');
      expect(res.status).toBe(200);
      expect(res.body.orders.map((o: { id: number }) => o.id)).toEqual([
        oldWaiting,
        newerWaiting,
        fresh,
        taken,
      ]);
      for (const order of res.body.orders) expect(Object.keys(order).sort()).toEqual(SUMMARY_KEYS);
      expect(res.body.orders[0]).toEqual({
        id: oldWaiting,
        serviceKey: 'elektrSocket',
        category: 'elektr',
        status: 'NEW',
        urgent: false,
        timeSlot: 'TODAY',
        visitStart: null,
        priceKind: 'FIXED',
        total: 60000,
        districtId: chilonzor,
        createdAt: expect.any(String),
        waitingMinutes: 40,
        customer: { id: customer.id, fullName: customerA.fullName, phone: customerA.phone },
        master: null,
        quote: null,
        warrantyOf: null,
      });
      expect(res.body.orders[2].waitingMinutes).toBe(5);
      expect(res.body.orders[3]).toMatchObject({
        status: 'ACCEPTED',
        waitingMinutes: null,
        master: { id: master.id, fullName: masterA.fullName, phone: masterA.phone },
      });
    });

    it('filters by status and by waiting, and rejects a bad filter', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      const fresh = await place(customer.agent);
      const waiting = await place(customer.agent);
      const taken = await place(customer.agent);
      await master.agent.post(`/api/master/orders/${taken}/take`);
      await age(waiting, 16);
      await age(taken, 30);
      const { agent } = await adminAgent();
      const ids = async (query: string) =>
        (await agent.get(`/api/admin/orders${query}`)).body.orders.map((o: { id: number }) => o.id);
      expect(await ids('?status=NEW')).toEqual([waiting, fresh]);
      expect(await ids('?status=ACCEPTED')).toEqual([taken]);
      expect(await ids('?status=CANCELLED')).toEqual([]);
      expect(await ids('?waiting=1')).toEqual([waiting]);
      expect(await ids('?status=NEW&waiting=1')).toEqual([waiting]);
      expect(await ids('?status=ACCEPTED&waiting=1')).toEqual([]);
      for (const query of [
        'status=new',
        'status=',
        'status=ADMIN',
        'status=NEW&status=ACCEPTED',
        'waiting=yes',
      ]) {
        const bad = await agent.get(`/api/admin/orders?${query}`);
        expect(bad.status).toBe(400);
        expect(bad.body).toMatchObject({ code: 'BAD_REQUEST' });
      }
    });

    it('filters by status group and counts every group', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      const fresh = await place(customer.agent);
      const waiting = await place(customer.agent);
      const taken = await place(customer.agent);
      const done = await place(customer.agent);
      const cancelled = await place(customer.agent);
      await master.agent.post(`/api/master/orders/${taken}/take`);
      await prisma.order.update({ where: { id: done }, data: { status: 'CONFIRMED' } });
      await prisma.order.update({ where: { id: cancelled }, data: { status: 'CANCELLED' } });
      await age(waiting, 16);
      const { agent } = await adminAgent();
      const list = async (query: string) => (await agent.get(`/api/admin/orders${query}`)).body;
      const ids = async (query: string) => (await list(query)).orders.map((o: { id: number }) => o.id);
      expect(await ids('?group=waiting')).toEqual([waiting]);
      expect(await ids('?group=new')).toEqual([waiting, fresh]);
      expect(await ids('?group=active')).toEqual([taken]);
      expect(await ids('?group=done')).toEqual([done]);
      expect(await ids('?group=cancelled')).toEqual([cancelled]);
      const counts = { waiting: 1, new: 2, active: 1, done: 1, cancelled: 1, all: 5 };
      expect((await list('')).counts).toEqual(counts);
      expect((await list('?group=done')).counts).toEqual(counts);
      for (const query of ['group=', 'group=NEW', 'group=x', 'group=new&group=done']) {
        const bad = await agent.get(`/api/admin/orders?${query}`);
        expect(bad.status).toBe(400);
        expect(bad.body).toMatchObject({ code: 'BAD_REQUEST' });
      }
    });

    it('returns at most the newest 100 orders', async () => {
      const customer = await signedIn(server, customerA);
      const first = await place(customer.agent);
      await age(first, 1);
      const base = await prisma.order.findUniqueOrThrow({
        where: { id: first },
        omit: { id: true, createdAt: true },
      });
      await prisma.order.createMany({
        data: Array.from({ length: 100 }, (_, i) => ({ ...base, clientKey: `bulk-${i}` })),
      });
      const { agent } = await adminAgent();
      const res = await agent.get('/api/admin/orders');
      expect(res.body.orders).toHaveLength(100);
      expect(res.body.orders.map((o: { id: number }) => o.id)).not.toContain(first);
    });

    it('shows the full order with the history and who acted', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      const orderId = await place(customer.agent, {}, { latitude: 41.28, longitude: 69.2 });
      await master.agent.post(`/api/master/orders/${orderId}/take`);
      await master.agent.post(`/api/master/orders/${orderId}/on-the-way`).send({ etaMinutes: 20 });
      const { agent } = await adminAgent();
      const res = await agent.get(`/api/admin/orders/${orderId}`);
      expect(res.status).toBe(200);
      expect(res.body.order).toEqual({
        id: orderId,
        serviceKey: 'elektrSocket',
        category: 'elektr',
        status: 'ON_THE_WAY',
        urgent: false,
        timeSlot: 'TODAY',
        visitStart: null,
        priceKind: 'FIXED',
        total: 60000,
        districtId: chilonzor,
        createdAt: expect.any(String),
        waitingMinutes: null,
        customer: { id: customer.id, fullName: customerA.fullName, phone: customerA.phone },
        master: { id: master.id, fullName: masterA.fullName, phone: masterA.phone },
        addressText: expect.stringContaining('Bunyodkor'),
        contactPhone: customerA.phone,
        latitude: 41.28,
        longitude: 69.2,
        description: 'Rozetka kuydi',
        baseAmount: 60000,
        surcharge: 0,
        materialsAmount: null,
        platformFee: null,
        feePaidAt: null,
        paidAmount: null,
        masterNote: null,
        cancelReason: null,
        etaMinutes: 20,
        quote: null,
        warrantyOf: null,
        review: null,
        warrantyOrderId: null,
        workPhotos: [],
        events: [
          { status: 'NEW', createdAt: expect.any(String), note: null, actorRole: 'CUSTOMER' },
          { status: 'ACCEPTED', createdAt: expect.any(String), note: null, actorRole: 'MASTER' },
          { status: 'ON_THE_WAY', createdAt: expect.any(String), note: null, actorRole: 'MASTER' },
        ],
      });
      for (const bad of ['999999', 'abc', '0']) {
        const missing = await agent.get(`/api/admin/orders/${bad}`);
        expect(missing.status).toBe(404);
        expect(missing.body).toMatchObject({ code: 'NOT_FOUND' });
      }
    });
  });

  describe('assigning', () => {
    it('offers only approved, matching masters with room, the least busy first', async () => {
      const customer = await signedIn(server, customerA);
      const other = await signedIn(server, customerB);
      const busyOne = await approvedMaster(masterA);
      const free = await approvedMaster(masterB, ['elektr', 'santexnika'], [yunusobod, chilonzor]);
      await approvedMaster(masterC, ['santexnika'], [chilonzor]);
      await approvedMaster(masterD, ['elektr'], [yunusobod]);
      const pending = await signedIn(server, masterE);
      await pending.agent.put('/api/master/profile').send({ districtIds: [chilonzor] });
      const firstJob = await place(other.agent);
      await busyOne.agent.post(`/api/master/orders/${firstJob}/take`);
      const orderId = await place(customer.agent);
      const { agent } = await adminAgent();
      const res = await agent.get(`/api/admin/orders/${orderId}/candidates`);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        masters: [
          { id: free.id, fullName: masterB.fullName, phone: masterB.phone, active: 0, debtBlocked: false },
          { id: busyOne.id, fullName: masterA.fullName, phone: masterA.phone, active: 1, debtBlocked: false },
        ],
      });
      for (let i = 0; i < 2; i += 1) {
        const job = await place(other.agent);
        expect((await busyOne.agent.post(`/api/master/orders/${job}/take`)).status).toBe(200);
      }
      const full = await agent.get(`/api/admin/orders/${orderId}/candidates`);
      expect(full.body.masters.map((m: { id: number }) => m.id)).toEqual([free.id]);
      const notNew = await agent.get(`/api/admin/orders/${firstJob}/candidates`);
      expect(notNew.body).toEqual({ masters: [] });
      expect((await agent.get('/api/admin/orders/999999/candidates')).status).toBe(404);
    });

    it('assigns a new order, writes the history and shows it to the master', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      const orderId = await place(customer.agent);
      const admin = await adminAgent();
      const res = await admin.agent.post(`/api/admin/orders/${orderId}/assign`).send({ masterId: master.id });
      expect(res.status).toBe(200);
      expect(res.body.order).toMatchObject({
        id: orderId,
        status: 'ASSIGNED',
        waitingMinutes: null,
        master: { id: master.id, fullName: masterA.fullName, phone: masterA.phone },
      });
      expect(
        res.body.order.events.map((e: { status: string; actorRole: string }) => [e.status, e.actorRole]),
      ).toEqual([
        ['NEW', 'CUSTOMER'],
        ['ASSIGNED', 'ADMIN'],
      ]);
      const event = await prisma.orderEvent.findFirstOrThrow({ where: { orderId, status: 'ASSIGNED' } });
      expect(event.actorId).toBe(admin.id);
      const list = await master.agent.get('/api/master/orders');
      expect(list.body.orders.map((o: { id: number; status: string }) => [o.id, o.status])).toEqual([
        [orderId, 'ASSIGNED'],
      ]);
      const detail = await master.agent.get(`/api/master/orders/${orderId}`);
      expect(detail.status).toBe(200);
      expect(detail.body.order.status).toBe('ASSIGNED');
      expect(detail.body.order).toMatchObject({ addressText: null, latitude: null, longitude: null });
      expect(detail.body.order.customer.phone).toBeNull();
      const available = await master.agent.get('/api/master/orders/available');
      expect(available.body.orders).toEqual([]);
      const seen = await customer.agent.get(`/api/orders/${orderId}`);
      expect(seen.body.order).toMatchObject({
        status: 'ASSIGNED',
        master: { fullName: masterA.fullName, phone: null },
      });
      const accepted = await master.agent.post(`/api/master/orders/${orderId}/accept`);
      expect(accepted.body.order.addressText).toContain('Bunyodkor');
      expect(accepted.body.order.customer.phone).not.toBeNull();
    });

    it('refuses a master who is not approved, of another category or district, or not a master', async () => {
      const customer = await signedIn(server, customerA);
      const orderId = await place(customer.agent);
      const otherCategory = await approvedMaster(masterA, ['santexnika'], [chilonzor]);
      const otherDistrict = await approvedMaster(masterB, ['elektr'], [yunusobod]);
      const pending = await signedIn(server, masterC);
      await pending.agent.put('/api/master/profile').send({ districtIds: [chilonzor] });
      const rejected = await approvedMaster(masterD);
      await prisma.masterProfile.update({ where: { userId: rejected.id }, data: { status: 'REJECTED' } });
      const admin = await adminAgent();
      for (const masterId of [
        otherCategory.id,
        otherDistrict.id,
        pending.id,
        rejected.id,
        customer.id,
        admin.id,
        999999,
      ]) {
        const res = await admin.agent.post(`/api/admin/orders/${orderId}/assign`).send({ masterId });
        expect(res.status).toBe(409);
        expect(res.body).toEqual({ code: 'MASTER_NOT_ELIGIBLE', message: 'Bu usta bu buyurtmani ololmaydi' });
      }
      for (const body of [{}, { masterId: '1' }, { masterId: 1.5 }, { masterId: 0 }, { masterId: null }]) {
        const res = await admin.agent.post(`/api/admin/orders/${orderId}/assign`).send(body);
        expect(res.status).toBe(400);
        expect(res.body).toMatchObject({ code: 'BAD_REQUEST' });
      }
      const missing = await admin.agent
        .post('/api/admin/orders/999999/assign')
        .send({ masterId: otherCategory.id });
      expect(missing.status).toBe(404);
      const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
      expect(order).toMatchObject({ status: 'NEW', masterId: null });
      expect(await prisma.orderEvent.count({ where: { orderId } })).toBe(1);
    });

    it('refuses a master with 3 active orders, counting assigned ones', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      const admin = await adminAgent();
      for (let i = 0; i < 3; i += 1) {
        const job = await place(customer.agent);
        const res = await admin.agent.post(`/api/admin/orders/${job}/assign`).send({ masterId: master.id });
        expect(res.status).toBe(200);
      }
      const orderId = await place(customer.agent);
      const res = await admin.agent.post(`/api/admin/orders/${orderId}/assign`).send({ masterId: master.id });
      expect(res.status).toBe(409);
      expect(res.body).toEqual({
        code: 'MASTER_BUSY',
        message: "Avval faol buyurtmalaringizni tugating (ko'pi bilan 3 ta)",
      });
      const take = await master.agent.post(`/api/master/orders/${orderId}/take`);
      expect(take.status).toBe(409);
      expect(take.body).toMatchObject({ code: 'MASTER_BUSY' });
    });

    it('refuses an order that is no longer new, even when two admins assign at once', async () => {
      const customer = await signedIn(server, customerA);
      const a = await approvedMaster(masterA);
      const b = await approvedMaster(masterB);
      const admin = await adminAgent();
      const taken = await place(customer.agent);
      await a.agent.post(`/api/master/orders/${taken}/take`);
      const late = await admin.agent.post(`/api/admin/orders/${taken}/assign`).send({ masterId: b.id });
      expect(late.status).toBe(409);
      expect(late.body).toEqual({ code: 'ORDER_TAKEN', message: 'Buyurtmani boshqa usta oldi' });
      const orderId = await place(customer.agent);
      const results = await Promise.all([
        admin.agent.post(`/api/admin/orders/${orderId}/assign`).send({ masterId: a.id }),
        admin.agent.post(`/api/admin/orders/${orderId}/assign`).send({ masterId: b.id }),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      expect(results.find((r) => r.status === 409)?.body).toMatchObject({ code: 'ORDER_TAKEN' });
      expect(await prisma.orderEvent.count({ where: { orderId, status: 'ASSIGNED' } })).toBe(1);
      const takeAfter = await b.agent.post(`/api/master/orders/${orderId}/take`);
      expect(takeAfter.status).toBe(409);
    });
  });

  describe('master answers an assignment', () => {
    it('accepts an assigned order and gets the same order as after taking', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      const other = await approvedMaster(masterB);
      const orderId = await place(customer.agent);
      const admin = await adminAgent();
      await admin.agent.post(`/api/admin/orders/${orderId}/assign`).send({ masterId: master.id });
      const foreign = await other.agent.post(`/api/master/orders/${orderId}/accept`);
      expect(foreign.status).toBe(409);
      expect(foreign.body).toEqual({
        code: 'ORDER_WRONG_STATUS',
        message: "Buyurtma holati o'zgargan. Sahifani yangilang",
      });
      const res = await master.agent.post(`/api/master/orders/${orderId}/accept`);
      expect(res.status).toBe(200);
      expect(Object.keys(res.body.order).sort()).toEqual(MASTER_ORDER_KEYS);
      expect(res.body.order).toMatchObject({
        id: orderId,
        status: 'ACCEPTED',
        customer: { fullName: customerA.fullName, phone: customerA.phone },
      });
      expect(res.body.order.events.map((e: { status: string }) => e.status)).toEqual([
        'NEW',
        'ASSIGNED',
        'ACCEPTED',
      ]);
      const event = await prisma.orderEvent.findFirstOrThrow({ where: { orderId, status: 'ACCEPTED' } });
      expect(event.actorId).toBe(master.id);
      const again = await master.agent.post(`/api/master/orders/${orderId}/accept`);
      expect(again.status).toBe(409);
      expect(again.body).toMatchObject({ code: 'ORDER_WRONG_STATUS' });
      const decline = await master.agent.post(`/api/master/orders/${orderId}/decline`).send({});
      expect(decline.status).toBe(409);
      expect(decline.body).toMatchObject({ code: 'ORDER_WRONG_STATUS' });
      const seen = await customer.agent.get(`/api/orders/${orderId}`);
      expect(seen.body.order.master).toEqual({
        fullName: masterA.fullName,
        phone: masterA.phone,
        verified: false,
      });
    });

    it('declines an assigned order back to new, with or without a reason', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      const admin = await adminAgent();
      const withReason = await place(customer.agent);
      const withoutReason = await place(customer.agent);
      for (const id of [withReason, withoutReason]) {
        await admin.agent.post(`/api/admin/orders/${id}/assign`).send({ masterId: master.id });
      }
      const tooLong = await master.agent
        .post(`/api/master/orders/${withReason}/decline`)
        .send({ reason: 'x'.repeat(301) });
      expect(tooLong.status).toBe(400);
      expect(tooLong.body).toMatchObject({ code: 'BAD_REQUEST' });
      const notText = await master.agent.post(`/api/master/orders/${withReason}/decline`).send({ reason: 5 });
      expect(notText.status).toBe(400);
      const res = await master.agent
        .post(`/api/master/orders/${withReason}/decline`)
        .send({ reason: '  Uzoqda  ' });
      expect(res.status).toBe(204);
      const blank = await master.agent
        .post(`/api/master/orders/${withoutReason}/decline`)
        .send({ reason: '   ' });
      expect(blank.status).toBe(204);
      for (const [id, note] of [
        [withReason, 'Uzoqda'],
        [withoutReason, null],
      ] as const) {
        const order = await prisma.order.findUniqueOrThrow({ where: { id } });
        expect(order).toMatchObject({ status: 'NEW', masterId: null });
        const events = await prisma.orderEvent.findMany({ where: { orderId: id }, orderBy: { id: 'asc' } });
        expect(events.map((e) => [e.status, e.note, e.actorId])).toEqual([
          ['NEW', null, customer.id],
          ['ASSIGNED', null, admin.id],
          ['NEW', note, master.id],
        ]);
      }
      expect((await master.agent.get(`/api/master/orders/${withReason}`)).status).toBe(404);
      const available = await master.agent.get('/api/master/orders/available');
      expect(available.body.orders.map((o: { id: number }) => o.id).sort()).toEqual(
        [withReason, withoutReason].sort(),
      );
      const candidates = await admin.agent.get(`/api/admin/orders/${withReason}/candidates`);
      expect(candidates.body.masters.map((m: { id: number }) => m.id)).toEqual([master.id]);
      const after = await master.agent.post(`/api/master/orders/${withReason}/decline`);
      expect(after.status).toBe(409);
      expect(after.body).toMatchObject({ code: 'ORDER_WRONG_STATUS' });
    });
  });

  describe('cancelling', () => {
    it('cancels with a reason, keeps the master in the history and frees his place', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      const ids: number[] = [];
      for (let i = 0; i < 3; i += 1) {
        const id = await place(customer.agent);
        expect((await master.agent.post(`/api/master/orders/${id}/take`)).status).toBe(200);
        ids.push(id);
      }
      await master.agent.post(`/api/master/orders/${ids[0]}/on-the-way`).send({ etaMinutes: 15 });
      await master.agent.post(`/api/master/orders/${ids[0]}/start`);
      const next = await place(customer.agent);
      expect((await master.agent.post(`/api/master/orders/${next}/take`)).body).toMatchObject({
        code: 'MASTER_BUSY',
      });
      const admin = await adminAgent();
      for (const reason of [undefined, '', '  ab  ', 'x'.repeat(301), 7]) {
        const bad = await admin.agent.post(`/api/admin/orders/${ids[0]}/cancel`).send({ reason });
        expect(bad.status).toBe(400);
        expect(bad.body).toEqual({ code: 'CANCEL_REASON_REQUIRED', message: 'Bekor qilish sababini yozing' });
      }
      const res = await admin.agent
        .post(`/api/admin/orders/${ids[0]}/cancel`)
        .send({ reason: '  Mijoz qo`ng`iroq qildi  ' });
      expect(res.status).toBe(200);
      expect(res.body.order).toMatchObject({
        id: ids[0],
        status: 'CANCELLED',
        cancelReason: 'Mijoz qo`ng`iroq qildi',
        etaMinutes: null,
        master: { id: master.id },
      });
      expect(res.body.order.events.at(-1)).toEqual({
        status: 'CANCELLED',
        createdAt: expect.any(String),
        note: 'Mijoz qo`ng`iroq qildi',
        actorRole: 'ADMIN',
      });
      const stored = await prisma.order.findUniqueOrThrow({ where: { id: ids[0] } });
      expect(stored).toMatchObject({ masterId: master.id, etaMinutes: null, etaSetAt: null });
      expect((await master.agent.post(`/api/master/orders/${next}/take`)).status).toBe(200);
      const seen = await customer.agent.get(`/api/orders/${ids[0]}`);
      expect(seen.body.order).toMatchObject({ status: 'CANCELLED', cancelReason: 'Mijoz qo`ng`iroq qildi' });
    });

    it('cancels from any open status but not a confirmed or cancelled order', async () => {
      const customer = await signedIn(server, customerA);
      const admin = await adminAgent();
      for (const status of [
        'NEW',
        'ASSIGNED',
        'ACCEPTED',
        'ON_THE_WAY',
        'IN_PROGRESS',
        'DONE_BY_MASTER',
      ] as const) {
        const id = await place(customer.agent);
        await prisma.order.update({ where: { id }, data: { status } });
        const res = await admin.agent
          .post(`/api/admin/orders/${id}/cancel`)
          .send({ reason: 'Admin bekor qildi' });
        expect(res.status).toBe(200);
        expect(res.body.order.status).toBe('CANCELLED');
      }
      for (const status of ['CONFIRMED', 'CANCELLED'] as const) {
        const id = await place(customer.agent);
        await prisma.order.update({ where: { id }, data: { status } });
        const res = await admin.agent
          .post(`/api/admin/orders/${id}/cancel`)
          .send({ reason: 'Admin bekor qildi' });
        expect(res.status).toBe(409);
        expect(res.body).toEqual({
          code: 'ORDER_CANNOT_CANCEL',
          message: "Bu buyurtmani endi bekor qilib bo'lmaydi. Admin bilan bog'laning",
        });
        expect(await prisma.orderEvent.count({ where: { orderId: id, status: 'CANCELLED' } })).toBe(0);
      }
      const missing = await admin.agent
        .post('/api/admin/orders/999999/cancel')
        .send({ reason: 'Admin bekor qildi' });
      expect(missing.status).toBe(404);
      const id = await place(customer.agent);
      const both = await Promise.all([
        admin.agent.post(`/api/admin/orders/${id}/cancel`).send({ reason: 'Birinchi sabab' }),
        admin.agent.post(`/api/admin/orders/${id}/cancel`).send({ reason: 'Ikkinchi sabab' }),
      ]);
      expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
      expect(await prisma.orderEvent.count({ where: { orderId: id, status: 'CANCELLED' } })).toBe(1);
    });
  });

  it('counts new and waiting orders on the overview', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(masterA);
    await place(customer.agent);
    const waiting = await place(customer.agent);
    const taken = await place(customer.agent);
    await master.agent.post(`/api/master/orders/${taken}/take`);
    await age(waiting, 16);
    await age(taken, 30);
    const { agent } = await adminAgent();
    const res = await agent.get('/api/admin/overview');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      customers: 1,
      masters: 1,
      pendingMasters: 0,
      newOrders: 2,
      waitingOrders: 1,
      openComplaints: 0,
      unpaidFees: 0,
    });
  });
});
