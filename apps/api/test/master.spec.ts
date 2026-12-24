import { INestApplication } from '@nestjs/common';
import { PrismaClient, ServiceCategory } from '@prisma/client';
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.factory';
import { distanceKm } from '../src/master/distance';
import { resetDb } from './helpers/db';
import { customerA, customerB, masterA, signedIn } from './helpers/auth';

type Agent = ReturnType<typeof request.agent>;
type Account = { agent: Agent; id: number };

const UPLOAD_DIR = process.env.UPLOAD_DIR as string;
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60, 1)]);
const masterB = { phone: '+998903334455', password: 'parol12345', fullName: 'Bobur Aliyev', role: 'MASTER' };
const masterC = { phone: '+998905556677', password: 'parol12345', fullName: 'Sardor Toshev', role: 'MASTER' };

const AVAILABLE_KEYS = [
  'category',
  'createdAt',
  'description',
  'distanceKm',
  'districtId',
  'id',
  'photos',
  'priceKind',
  'serviceKey',
  'timeSlot',
  'total',
  'urgent',
  'visitStart',
].sort();
const SUMMARY_KEYS = [
  'category',
  'createdAt',
  'districtId',
  'id',
  'serviceKey',
  'status',
  'timeSlot',
  'total',
  'urgent',
  'visitStart',
  'warrantyOf',
];
const ORDER_KEYS = [
  ...SUMMARY_KEYS,
  'addressText',
  'baseAmount',
  'customer',
  'description',
  'etaMinutes',
  'etaSetAt',
  'events',
  'latitude',
  'longitude',
  'masterNote',
  'materialsAmount',
  'paymentMethod',
  'photos',
  'priceKind',
  'quote',
  'review',
  'surcharge',
  'warrantyOrderId',
  'workPhotos',
].sort();

describe('master distance', () => {
  it('measures a straight line in km rounded to 0.1', () => {
    expect(distanceKm(41.3, 69.2, 41.3, 69.3)).toBe(8.4);
    expect(distanceKm(41.3, 69.2, 41.31, 69.2)).toBe(1.1);
    expect(distanceKm(41.3, 69.2, 41.3, 69.2)).toBe(0);
  });
});

describe('master', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let chilonzor: number;
  let yunusobod: number;
  let olmazor: number;
  let keySeq = 0;
  const prisma = new PrismaClient();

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
      clientKey: `master-key-${keySeq}`,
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

  async function takenBy(master: Account, customer: Account): Promise<number> {
    const orderId = await place(customer.agent);
    const res = await master.agent.post(`/api/master/orders/${orderId}/take`);
    if (res.status !== 200) throw new Error(`take failed: ${res.status}`);
    return orderId;
  }

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    server = app.getHttpServer();
    chilonzor = (await prisma.district.findUniqueOrThrow({ where: { slug: 'chilonzor' } })).id;
    yunusobod = (await prisma.district.findUniqueOrThrow({ where: { slug: 'yunusobod' } })).id;
    olmazor = (await prisma.district.findUniqueOrThrow({ where: { slug: 'olmazor' } })).id;
  });

  beforeEach(async () => {
    await resetDb(prisma);
    rmSync(UPLOAD_DIR, { recursive: true, force: true });
  });

  afterAll(async () => {
    rmSync(UPLOAD_DIR, { recursive: true, force: true });
    await app.close();
    await prisma.$disconnect();
  });

  describe('access', () => {
    it('refuses anonymous callers and non-masters', async () => {
      expect((await request(server).get('/api/master/profile')).status).toBe(401);
      const customer = await signedIn(server, customerA);
      for (const res of [
        await customer.agent.get('/api/master/profile'),
        await customer.agent.put('/api/master/profile').send({}),
        await customer.agent.get('/api/master/orders/available'),
        await customer.agent.get('/api/master/orders'),
        await customer.agent.post('/api/master/orders/1/take'),
      ]) {
        expect(res.status).toBe(403);
        expect(res.body).toMatchObject({ code: 'FORBIDDEN' });
      }
    });

    it('no longer has the document upload and delete routes', async () => {
      const { agent, id } = await signedIn(server, masterA);
      const upload = await agent.post('/api/master/documents').set('Content-Type', 'image/jpeg').send(JPEG);
      expect(upload.status).toBe(404);
      expect(upload.body).toMatchObject({ code: 'NOT_FOUND' });
      const profile = await prisma.masterProfile.findUniqueOrThrow({ where: { userId: id } });
      const document = await prisma.masterDocument.create({
        data: { masterProfileId: profile.id, fileName: 'pasport.jpg', mime: 'image/jpeg', size: 64 },
      });
      const removed = await agent.delete(`/api/master/documents/${document.id}`);
      expect(removed.status).toBe(404);
      expect(await prisma.masterDocument.count()).toBe(1);
      expect(existsSync(join(UPLOAD_DIR, 'masters'))).toBe(false);
      expect((await agent.get('/api/master/profile')).body.profile.documents).toEqual([{ id: document.id }]);
    });
  });

  describe('profile', () => {
    it('starts with the categories the admin chose and no districts', async () => {
      const { agent } = await signedIn(server, masterA);
      const res = await agent.get('/api/master/profile');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        profile: {
          status: 'PENDING',
          categories: ['elektr'],
          districtIds: [],
          about: '',
          documents: [],
          appliedAt: null,
          rating: { average: null, count: 0 },
          debt: { amount: 0, limit: 300_000, blocked: false },
          payoutCard: null,
        },
      });
    });

    it('saves only the districts and the about text', async () => {
      const { agent } = await signedIn(server, masterA);
      const res = await agent.put('/api/master/profile').send({
        districtIds: [yunusobod, chilonzor],
        about: '  10 yillik tajriba  ',
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        profile: {
          status: 'PENDING',
          categories: ['elektr'],
          districtIds: [chilonzor, yunusobod].sort((a, b) => a - b),
          about: '10 yillik tajriba',
          documents: [],
          appliedAt: null,
          rating: { average: null, count: 0 },
          debt: { amount: 0, limit: 300_000, blocked: false },
          payoutCard: null,
        },
      });
      const again = await agent.put('/api/master/profile').send({ districtIds: [olmazor] });
      expect(again.body.profile).toMatchObject({ categories: ['elektr'], districtIds: [olmazor], about: '' });
      expect(await prisma.masterDistrict.count()).toBe(1);
      expect((await agent.get('/api/master/profile')).body).toEqual(again.body);
    });

    it('saves, keeps and clears the payout card and rejects a wrong one', async () => {
      const { agent } = await signedIn(server, masterA);
      const saved = await agent
        .put('/api/master/profile')
        .send({ districtIds: [chilonzor], payoutCard: '8600 1234-5678 9012' });
      expect(saved.status).toBe(200);
      expect(saved.body.profile.payoutCard).toBe('8600123456789012');
      const kept = await agent.put('/api/master/profile').send({ districtIds: [chilonzor] });
      expect(kept.body.profile.payoutCard).toBe('8600123456789012');
      for (const payoutCard of ['8600 1234', '8600123456789012345', 'abcd123456789012', 8600123456789012]) {
        const bad = await agent.put('/api/master/profile').send({ districtIds: [chilonzor], payoutCard });
        expect(bad.status).toBe(400);
        expect(bad.body).toMatchObject({ code: 'CARD_INVALID' });
      }
      const cleared = await agent
        .put('/api/master/profile')
        .send({ districtIds: [chilonzor], payoutCard: '' });
      expect(cleared.body.profile.payoutCard).toBeNull();
    });

    it('ignores categories, status and other fields sent by the master', async () => {
      const { agent, id } = await signedIn(server, masterA);
      for (const extra of [
        { categories: ['santexnika', 'elektr'] },
        { categories: [] },
        { categories: ['gaz'] },
        { categories: 'santexnika' },
        { status: 'APPROVED', verifiedAt: '2026-12-01T00:00:00.000Z', fullName: 'Boshqa Ism' },
      ]) {
        const res = await agent.put('/api/master/profile').send({ districtIds: [chilonzor], ...extra });
        expect(res.status).toBe(200);
        expect(res.body.profile).toMatchObject({ status: 'PENDING', categories: ['elektr'] });
      }
      const row = await prisma.masterProfile.findUniqueOrThrow({ where: { userId: id } });
      expect(row).toMatchObject({ status: 'PENDING', categories: ['elektr'], verifiedAt: null });
      expect((await agent.get('/api/auth/me')).body.user.fullName).toBe(masterA.fullName);
    });

    it('rejects invalid districts and about', async () => {
      const { agent } = await signedIn(server, masterA);
      const good = { districtIds: [chilonzor], about: 'Usta' };
      const thirteen = Array.from({ length: 13 }, (_, i) => i + 1);
      for (const districtIds of [
        [],
        [999999],
        [chilonzor, chilonzor],
        thirteen,
        [String(chilonzor)],
        undefined,
        [0],
        [1.5],
      ]) {
        const res = await agent.put('/api/master/profile').send({ ...good, districtIds });
        expect(res.status).toBe(400);
        expect(res.body).toEqual({ code: 'DISTRICTS_INVALID', message: 'Kamida bitta tumanni tanlang' });
      }
      for (const about of ['x'.repeat(501), 'Usta\u0000', 12]) {
        const res = await agent.put('/api/master/profile').send({ ...good, about });
        expect(res.status).toBe(400);
        expect(res.body).toMatchObject({ code: 'BAD_REQUEST' });
      }
      expect(
        (await agent.put('/api/master/profile').send({ ...good, about: `  ${'x'.repeat(500)}  ` })).status,
      ).toBe(200);
      const all = await prisma.district.findMany({ select: { id: true } });
      const everywhere = await agent
        .put('/api/master/profile')
        .send({ ...good, districtIds: all.map((d) => d.id) });
      expect(everywhere.status).toBe(200);
      expect(everywhere.body.profile.districtIds).toHaveLength(12);
    });

    it('never changes the status or the application date', async () => {
      const { agent, id } = await signedIn(server, masterA);
      const appliedAt = new Date('2026-12-01T00:00:00.000Z');
      for (const status of ['PENDING', 'REJECTED', 'APPROVED'] as const) {
        await prisma.masterProfile.update({ where: { userId: id }, data: { status, appliedAt } });
        const res = await agent
          .put('/api/master/profile')
          .send({ districtIds: [yunusobod], about: `Yangi ${status}` });
        expect(res.status).toBe(200);
        expect(res.body.profile).toMatchObject({
          status,
          categories: ['elektr'],
          districtIds: [yunusobod],
          about: `Yangi ${status}`,
          appliedAt: '2026-12-01T00:00:00.000Z',
        });
        expect((await agent.get('/api/auth/me')).body.user.masterStatus).toBe(status);
      }
    });
  });

  describe('available orders', () => {
    it('refuses a master who is not approved', async () => {
      const { agent, id } = await signedIn(server, masterA);
      const customer = await signedIn(server, customerA);
      const orderId = await place(customer.agent);
      await agent.put('/api/master/profile').send({ districtIds: [chilonzor] });
      for (const status of ['PENDING', 'REJECTED'] as const) {
        await prisma.masterProfile.update({ where: { userId: id }, data: { status } });
        for (const res of [
          await agent.get('/api/master/orders/available'),
          await agent.post(`/api/master/orders/${orderId}/take`),
        ]) {
          expect(res.status).toBe(403);
          expect(res.body).toEqual({ code: 'MASTER_NOT_APPROVED', message: 'Arizangiz hali tasdiqlanmagan' });
        }
      }
      expect((await prisma.order.findUniqueOrThrow({ where: { id: orderId } })).status).toBe('NEW');
    });

    it('shows new untaken orders of the master categories and districts without the exact place', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA, ['elektr'], [chilonzor, olmazor]);
      const other = await approvedMaster(masterB);
      const visible = await place(
        customer.agent,
        { description: 'Rozetka ishlamayapti' },
        { latitude: 41.31, longitude: 69.2 },
      );
      await prisma.orderPhoto.create({
        data: { orderId: visible, fileName: 'x.jpg', mime: 'image/jpeg', size: 1 },
      });
      const inOlmazor = await place(customer.agent, {}, { districtId: olmazor });
      await place(customer.agent, {}, { districtId: yunusobod });
      await place(customer.agent, { serviceKey: 'santexnikaTap' });
      const cancelled = await place(customer.agent);
      await prisma.order.update({ where: { id: cancelled }, data: { status: 'CANCELLED' } });
      await takenBy(other, customer);
      const res = await master.agent.get('/api/master/orders/available');
      expect(res.status).toBe(200);
      expect(res.body.orders.map((o: { id: number }) => o.id)).toEqual([visible, inOlmazor]);
      const first = res.body.orders[0];
      expect(Object.keys(first).sort()).toEqual(AVAILABLE_KEYS);
      expect(first).toEqual({
        id: visible,
        serviceKey: 'elektrSocket',
        category: 'elektr',
        urgent: false,
        timeSlot: 'TODAY',
        visitStart: null,
        priceKind: 'FIXED',
        total: 60000,
        districtId: chilonzor,
        description: 'Rozetka ishlamayapti',
        photos: [{ id: expect.any(Number) }],
        distanceKm: null,
        createdAt: expect.any(String),
      });
      const text = JSON.stringify(res.body);
      for (const secret of ['Bunyodkor', 'Ali Valiyev', customerA.phone, '41.31', 'latitude', 'customer']) {
        expect(text).not.toContain(secret);
      }
    });

    it('puts urgent orders first, then the nearest, then orders without a point, oldest first', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      const far = await place(customer.agent, {}, { latitude: 41.3, longitude: 69.3 });
      const near = await place(customer.agent, {}, { latitude: 41.31, longitude: 69.2 });
      const noPointOld = await place(customer.agent);
      const urgentFar = await place(customer.agent, { urgent: true }, { latitude: 41.3, longitude: 69.3 });
      const noPointNew = await place(customer.agent);
      const urgentNoPoint = await place(customer.agent, { urgent: true });
      const res = await master.agent.get('/api/master/orders/available?lat=41.3&lon=69.2');
      expect(res.status).toBe(200);
      expect(
        res.body.orders.map((o: { id: number; distanceKm: number | null }) => [o.id, o.distanceKm]),
      ).toEqual([
        [urgentFar, 8.4],
        [urgentNoPoint, null],
        [near, 1.1],
        [far, 8.4],
        [noPointOld, null],
        [noPointNew, null],
      ]);
      const withoutLocation = await master.agent.get('/api/master/orders/available?lat=&lon=');
      expect(withoutLocation.status).toBe(200);
      expect(withoutLocation.body.orders.map((o: { id: number }) => o.id)).toEqual([
        urgentFar,
        urgentNoPoint,
        far,
        near,
        noPointOld,
        noPointNew,
      ]);
    });

    it('shows the chosen visit window in the available list, on take and in own orders', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      const orderId = await place(customer.agent);
      const visitStart = new Date('2026-12-18T09:00:00.000Z');
      await prisma.order.update({ where: { id: orderId }, data: { timeSlot: 'SCHEDULED', visitStart } });
      const available = await master.agent.get('/api/master/orders/available');
      expect(available.body.orders[0]).toMatchObject({
        id: orderId,
        timeSlot: 'SCHEDULED',
        visitStart: visitStart.toISOString(),
      });
      const taken = await master.agent.post(`/api/master/orders/${orderId}/take`);
      expect(taken.body.order).toMatchObject({ timeSlot: 'SCHEDULED', visitStart: visitStart.toISOString() });
      const own = await master.agent.get('/api/master/orders');
      expect(own.body.orders[0]).toMatchObject({ id: orderId, visitStart: visitStart.toISOString() });
      const detail = await master.agent.get(`/api/master/orders/${orderId}`);
      expect(detail.body.order.visitStart).toBe(visitStart.toISOString());
    });

    it('needs both coordinates or none', async () => {
      const master = await approvedMaster(masterA);
      for (const query of [
        'lat=41.3',
        'lon=69.2',
        'lat=abc&lon=69.2',
        'lat=91&lon=69.2',
        'lat=41.3&lon=181',
        'lat=41.3&lat=41.4&lon=69.2',
        'lat=&lon=69.2',
      ]) {
        const res = await master.agent.get(`/api/master/orders/available?${query}`);
        expect({ query, status: res.status }).toEqual({ query, status: 400 });
        expect(res.body).toMatchObject({ code: 'BAD_REQUEST' });
      }
    });
  });

  describe('taking an order', () => {
    it('gives the order with the full address and customer contact to the master who takes it', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      const orderId = await place(customer.agent, {}, { latitude: 41.31, longitude: 69.2, apartment: '45' });
      const res = await master.agent.post(`/api/master/orders/${orderId}/take`);
      expect(res.status).toBe(200);
      expect(Object.keys(res.body.order).sort()).toEqual(ORDER_KEYS);
      expect(res.body.order).toEqual({
        id: orderId,
        serviceKey: 'elektrSocket',
        category: 'elektr',
        status: 'ACCEPTED',
        urgent: false,
        timeSlot: 'TODAY',
        visitStart: null,
        total: 60000,
        districtId: chilonzor,
        createdAt: expect.any(String),
        priceKind: 'FIXED',
        baseAmount: 60000,
        surcharge: 0,
        description: 'Rozetka kuydi',
        addressText: 'Bunyodkor, 12, 45',
        latitude: 41.31,
        longitude: 69.2,
        customer: { fullName: 'Ali Valiyev', phone: customerA.phone },
        photos: [],
        workPhotos: [],
        quote: null,
        paymentMethod: 'CASH',
        review: null,
        warrantyOf: null,
        warrantyOrderId: null,
        events: [
          { status: 'NEW', createdAt: expect.any(String) },
          { status: 'ACCEPTED', createdAt: expect.any(String) },
        ],
        etaMinutes: null,
        etaSetAt: null,
        materialsAmount: null,
        masterNote: null,
      });
      const events = await prisma.orderEvent.findMany({ where: { orderId }, orderBy: { id: 'asc' } });
      expect(events[1]).toMatchObject({ status: 'ACCEPTED', actorId: master.id });
      expect((await master.agent.get(`/api/master/orders/${orderId}`)).body).toEqual(res.body);
      expect((await master.agent.get('/api/master/orders/available')).body.orders).toEqual([]);
      const seen = await customer.agent.get(`/api/orders/${orderId}`);
      expect(seen.body.order.master).toEqual({
        fullName: 'Jasur Karimov',
        phone: masterA.phone,
        verified: false,
        payoutCard: null,
      });
      const repeat = await master.agent.post(`/api/master/orders/${orderId}/take`);
      expect(repeat.status).toBe(200);
      expect(await prisma.orderEvent.count({ where: { orderId, status: 'ACCEPTED' } })).toBe(1);
    });

    it('lets only one of two masters take the same order', async () => {
      const customer = await signedIn(server, customerA);
      const a = await approvedMaster(masterA);
      const b = await approvedMaster(masterB);
      const orderId = await place(customer.agent);
      const results = await Promise.all([
        a.agent.post(`/api/master/orders/${orderId}/take`),
        b.agent.post(`/api/master/orders/${orderId}/take`),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      const lost = results.find((r) => r.status === 409);
      expect(lost?.body).toEqual({ code: 'ORDER_TAKEN', message: 'Buyurtmani boshqa usta oldi' });
      const winner = results[0].status === 200 ? a : b;
      expect((await prisma.order.findUniqueOrThrow({ where: { id: orderId } })).masterId).toBe(winner.id);
      expect(await prisma.orderEvent.count({ where: { orderId, status: 'ACCEPTED' } })).toBe(1);
      const late = await (winner === a ? b : a).agent.post(`/api/master/orders/${orderId}/take`);
      expect(late.status).toBe(409);
      expect(late.body).toMatchObject({ code: 'ORDER_TAKEN' });
    });

    it('allows at most 3 active orders, even when taken at the same time', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      const ids: number[] = [];
      for (let i = 0; i < 5; i += 1) ids.push(await place(customer.agent));
      const results = await Promise.all(ids.map((id) => master.agent.post(`/api/master/orders/${id}/take`)));
      expect(results.filter((r) => r.status === 200)).toHaveLength(3);
      const busy = results.filter((r) => r.status === 409);
      expect(busy).toHaveLength(2);
      for (const res of busy) {
        expect(res.body).toEqual({
          code: 'MASTER_BUSY',
          message: "Avval faol buyurtmalaringizni tugating (ko'pi bilan 3 ta)",
        });
      }
      expect(await prisma.order.count({ where: { masterId: master.id } })).toBe(3);
      const active = await prisma.order.findFirstOrThrow({ where: { masterId: master.id } });
      await prisma.order.update({ where: { id: active.id }, data: { status: 'DONE_BY_MASTER' } });
      const free = ids[results.findIndex((r) => r.status === 409)];
      expect((await master.agent.post(`/api/master/orders/${free}/take`)).status).toBe(200);
    });

    it('does not let a master take an order outside his categories or districts', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      const otherDistrict = await place(customer.agent, {}, { districtId: yunusobod });
      const otherCategory = await place(customer.agent, { serviceKey: 'santexnikaTap' });
      for (const id of [otherDistrict, otherCategory, 999999]) {
        const res = await master.agent.post(`/api/master/orders/${id}/take`);
        expect(res.status).toBe(404);
        expect(res.body).toMatchObject({ code: 'NOT_FOUND' });
      }
      expect((await master.agent.post('/api/master/orders/abc/take')).status).toBe(404);
      expect(await prisma.order.count({ where: { masterId: { not: null } } })).toBe(0);
    });
  });

  describe('working an order', () => {
    it('walks the order from accepted to done and lets the customer confirm', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      const orderId = await takenBy(master, customer);
      const seen = await customer.agent.get(`/api/orders/${orderId}`);
      expect(seen.body.order).toMatchObject({ status: 'ACCEPTED', canCancel: true });
      const finished = await master.agent
        .post(`/api/master/orders/${orderId}/finish`)
        .send({ note: '  Rozetka almashtirildi  ', materialsAmount: 45000 });
      expect(finished.status).toBe(200);
      expect(finished.body.order).toMatchObject({
        status: 'DONE_BY_MASTER',
        masterNote: 'Rozetka almashtirildi',
        materialsAmount: 45000,
      });
      expect(finished.body.order.events.map((e: { status: string }) => e.status)).toEqual([
        'NEW',
        'ACCEPTED',
        'DONE_BY_MASTER',
      ]);
      const row = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
      expect(row.doneAt).toBeInstanceOf(Date);
      const events = await prisma.orderEvent.findMany({ where: { orderId }, orderBy: { id: 'asc' } });
      expect(events.slice(1).every((event) => event.actorId === master.id)).toBe(true);
      const view = await customer.agent.get(`/api/orders/${orderId}`);
      expect(view.body.order).toMatchObject({
        canConfirm: true,
        materialsAmount: 45000,
        masterNote: 'Rozetka almashtirildi',
      });
      const confirmed = await customer.agent.post(`/api/orders/${orderId}/confirm`);
      expect(confirmed.status).toBe(200);
      expect(confirmed.body.order.status).toBe('CONFIRMED');
      expect((await master.agent.get(`/api/master/orders/${orderId}`)).body.order.status).toBe('CONFIRMED');
    });

    it('finishes without a note or materials', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      const orderId = await takenBy(master, customer);
      const res = await master.agent
        .post(`/api/master/orders/${orderId}/finish`)
        .send({ note: '   ', materialsAmount: null });
      expect(res.status).toBe(200);
      expect(res.body.order).toMatchObject({
        status: 'DONE_BY_MASTER',
        masterNote: null,
        materialsAmount: null,
      });
    });

    it('answers a step from the wrong status with ORDER_WRONG_STATUS', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      const orderId = await takenBy(master, customer);
      const wrong = { code: 'ORDER_WRONG_STATUS', message: "Buyurtma holati o'zgargan. Sahifani yangilang" };
      expect((await master.agent.post(`/api/master/orders/${orderId}/finish`).send({})).status).toBe(200);
      for (const res of [
        await master.agent.post(`/api/master/orders/${orderId}/finish`).send({}),
        await master.agent.post(`/api/master/orders/${orderId}/release`).send({ reason: 'Vaqtim yetmaydi' }),
      ]) {
        expect(res.status).toBe(409);
        expect(res.body).toEqual(wrong);
      }
      const cancelledId = await takenBy(master, customer);
      expect(
        (await customer.agent.post(`/api/orders/${cancelledId}/cancel`).send({ reason: 'Fikrimdan qaytdim' }))
          .status,
      ).toBe(200);
      const afterCancel = await master.agent.post(`/api/master/orders/${cancelledId}/finish`).send({});
      expect(afterCancel.status).toBe(409);
      expect(afterCancel.body).toEqual(wrong);
      expect((await prisma.order.findUniqueOrThrow({ where: { id: cancelledId } })).status).toBe('CANCELLED');
    });

    it('asks the final price when finishing a from-priced job and shows it to the customer', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      const orderId = await place(customer.agent, { serviceKey: 'elektrLine' });
      expect((await master.agent.post(`/api/master/orders/${orderId}/take`)).status).toBe(200);
      for (const amount of [undefined, 999, 150_500, 50_001_000, '200000']) {
        const res = await master.agent.post(`/api/master/orders/${orderId}/finish`).send({ amount });
        expect(res.status).toBe(400);
        expect(res.body).toMatchObject({ code: 'QUOTE_INVALID' });
      }
      const done = await master.agent
        .post(`/api/master/orders/${orderId}/finish`)
        .send({ amount: 220_000, note: 'Yangi liniya 12 metr' });
      expect(done.status).toBe(200);
      const seen = (await customer.agent.get(`/api/orders/${orderId}`)).body.order;
      expect(seen).toMatchObject({
        status: 'DONE_BY_MASTER',
        priceKind: 'FROM',
        baseAmount: 220_000,
        total: 220_000,
        quote: { amount: 220_000, status: 'APPROVED' },
        canConfirm: true,
      });
    });

    it('adds the urgent 30% to the final price, rounded to 1 000', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      const orderId = await place(customer.agent, {
        serviceKey: 'elektrLine',
        urgent: true,
        timeSlot: 'ASAP',
      });
      await master.agent.post(`/api/master/orders/${orderId}/take`);
      const done = await master.agent.post(`/api/master/orders/${orderId}/finish`).send({ amount: 155_000 });
      expect(done.body.order).toMatchObject({ baseAmount: 155_000, surcharge: 47_000, total: 202_000 });
    });

    it('needs no price when finishing a fixed-price job', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      const orderId = await takenBy(master, customer);
      const done = await master.agent.post(`/api/master/orders/${orderId}/finish`).send({ amount: 90_000 });
      expect(done.status).toBe(200);
      const seen = (await customer.agent.get(`/api/orders/${orderId}`)).body.order;
      expect(seen).toMatchObject({ total: 60_000, quote: null });
    });

    it("shows the master's card to a customer who pays by card, and only then", async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      await master.agent
        .put('/api/master/profile')
        .send({ districtIds: [chilonzor], payoutCard: '8600123456789012' });
      const card = await place(customer.agent, { paymentMethod: 'CARD' });
      const cash = await place(customer.agent);
      expect((await customer.agent.get(`/api/orders/${card}`)).body.order).toMatchObject({
        paymentMethod: 'CARD',
        master: null,
      });
      await master.agent.post(`/api/master/orders/${card}/take`);
      await master.agent.post(`/api/master/orders/${cash}/take`);
      expect((await customer.agent.get(`/api/orders/${card}`)).body.order.master.payoutCard).toBe(
        '8600123456789012',
      );
      const cashView = (await customer.agent.get(`/api/orders/${cash}`)).body.order;
      expect(cashView).toMatchObject({ paymentMethod: 'CASH', master: { payoutCard: null } });
      expect((await master.agent.get(`/api/master/orders/${card}`)).body.order.paymentMethod).toBe('CARD');
      const bad = await customer.agent.post('/api/orders').send({
        serviceKey: 'elektrSocket',
        description: 'Rozetka kuydi',
        timeSlot: 'TODAY',
        clientKey: 'master-key-bad-pay',
        paymentMethod: 'CRYPTO',
        address: { districtId: chilonzor, street: 'Bunyodkor', house: '12' },
      });
      expect(bad.status).toBe(400);
    });

    it('validates the materials, note and release reason', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(masterA);
      const orderId = await takenBy(master, customer);
      for (const reason of ['ab', ' ', 'x'.repeat(301), 5, undefined, 'Sabab\u0000bor']) {
        const res = await master.agent.post(`/api/master/orders/${orderId}/release`).send({ reason });
        expect(res.status).toBe(400);
        expect(res.body).toEqual({ code: 'RELEASE_REASON_REQUIRED', message: 'Voz kechish sababini yozing' });
      }
      for (const materialsAmount of [-1, 1.5, '100', 100_000_001]) {
        const res = await master.agent.post(`/api/master/orders/${orderId}/finish`).send({ materialsAmount });
        expect(res.status).toBe(400);
        expect(res.body).toEqual({ code: 'MATERIALS_INVALID', message: "Material summasini to'g'ri yozing" });
      }
      for (const note of ['x'.repeat(501), 7, 'Izoh\u0000']) {
        const res = await master.agent.post(`/api/master/orders/${orderId}/finish`).send({ note });
        expect(res.status).toBe(400);
        expect(res.body).toMatchObject({ code: 'BAD_REQUEST' });
      }
      expect((await prisma.order.findUniqueOrThrow({ where: { id: orderId } })).status).toBe('ACCEPTED');
      const edge = await master.agent
        .post(`/api/master/orders/${orderId}/finish`)
        .send({ materialsAmount: 100_000_000 });
      expect(edge.status).toBe(200);
    });

    it('releases an accepted order back to new for the other masters', async () => {
      const customer = await signedIn(server, customerA);
      const a = await approvedMaster(masterA);
      const b = await approvedMaster(masterB);
      const orderId = await takenBy(a, customer);
      const res = await a.agent
        .post(`/api/master/orders/${orderId}/release`)
        .send({ reason: '  Mashinam buzildi  ' });
      expect(res.status).toBe(204);
      expect(res.text).toBe('');
      expect(res.body).toEqual({});
      const row = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
      expect(row).toMatchObject({ status: 'NEW', masterId: null });
      const last = await prisma.orderEvent.findFirstOrThrow({ where: { orderId }, orderBy: { id: 'desc' } });
      expect(last).toMatchObject({ status: 'NEW', actorId: a.id, note: 'Mashinam buzildi' });
      expect((await a.agent.get(`/api/master/orders/${orderId}`)).status).toBe(404);
      expect((await a.agent.get('/api/master/orders')).body.orders).toEqual([]);
      expect(
        (await b.agent.get('/api/master/orders/available')).body.orders.map((o: { id: number }) => o.id),
      ).toEqual([orderId]);
      expect(
        (await a.agent.post(`/api/master/orders/${orderId}/release`).send({ reason: 'Yana voz' })).status,
      ).toBe(404);
      expect((await b.agent.post(`/api/master/orders/${orderId}/take`)).status).toBe(200);
      expect((await customer.agent.get(`/api/orders/${orderId}`)).body.order.master.fullName).toBe(
        'Bobur Aliyev',
      );
      expect((await a.agent.get(`/api/master/orders/${orderId}`)).status).toBe(404);
      expect((await a.agent.get('/api/master/orders')).body.orders).toEqual([]);
      expect((await b.agent.get('/api/master/orders')).body.orders.map((o: { id: number }) => o.id)).toEqual([
        orderId,
      ]);
    });

    it("hides another master's order", async () => {
      const customer = await signedIn(server, customerA);
      const a = await approvedMaster(masterA);
      const b = await approvedMaster(masterB);
      const orderId = await takenBy(a, customer);
      for (const res of [
        await b.agent.get(`/api/master/orders/${orderId}`),
        await b.agent.post(`/api/master/orders/${orderId}/finish`).send({}),
        await b.agent.post(`/api/master/orders/${orderId}/release`).send({ reason: 'Begona voz' }),
        await b.agent.get('/api/master/orders/abc'),
      ]) {
        expect(res.status).toBe(404);
        expect(res.body).toMatchObject({ code: 'NOT_FOUND' });
      }
      expect((await prisma.order.findUniqueOrThrow({ where: { id: orderId } })).status).toBe('ACCEPTED');
    });

    it("lists the master's own orders with active ones first, then the newest", async () => {
      const customer = await signedIn(server, customerA);
      const customer2 = await signedIn(server, customerB);
      const master = await approvedMaster(masterA);
      const doneOld = await takenBy(master, customer);
      const active = await takenBy(master, customer2);
      const doneNew = await takenBy(master, customer);
      await prisma.order.updateMany({
        where: { id: { in: [doneOld, doneNew] } },
        data: { status: 'CONFIRMED' },
      });
      const res = await master.agent.get('/api/master/orders');
      expect(res.status).toBe(200);
      expect(res.body.orders.map((o: { id: number }) => o.id)).toEqual([active, doneNew, doneOld]);
      expect(Object.keys(res.body.orders[0]).sort()).toEqual([...SUMMARY_KEYS].sort());
    });
  });

  describe('order photos for masters', () => {
    it('shows photos of a matching new order to approved masters and then only to the one who took it', async () => {
      const customer = await signedIn(server, customerA);
      const a = await approvedMaster(masterA);
      const b = await approvedMaster(masterB);
      const elsewhere = await approvedMaster(masterC, ['elektr'], [yunusobod]);
      const pending = await signedIn(server, { ...masterA, phone: '+998909998877' });
      await pending.agent.put('/api/master/profile').send({ districtIds: [chilonzor] });
      const orderId = await place(customer.agent);
      const photo = await customer.agent
        .post(`/api/orders/${orderId}/photos`)
        .set('Content-Type', 'image/jpeg')
        .send(JPEG);
      const url = `/api/orders/${orderId}/photos/${photo.body.photo.id}`;
      expect((await a.agent.get(url)).status).toBe(200);
      expect((await b.agent.get(url)).status).toBe(200);
      expect((await elsewhere.agent.get(url)).status).toBe(404);
      expect((await pending.agent.get(url)).status).toBe(404);
      expect((await a.agent.post(`/api/master/orders/${orderId}/take`)).status).toBe(200);
      const own = await a.agent.get(url);
      expect(own.status).toBe(200);
      expect(own.headers['content-type']).toBe('image/jpeg');
      const lost = await b.agent.get(url);
      expect(lost.status).toBe(404);
      expect(lost.body).toEqual({ code: 'NOT_FOUND', message: 'Topilmadi' });
      expect((await customer.agent.get(url)).status).toBe(200);
      const upload = await a.agent
        .post(`/api/orders/${orderId}/photos`)
        .set('Content-Type', 'image/jpeg')
        .send(JPEG);
      expect(upload.status).toBe(403);
    });
  });
});
