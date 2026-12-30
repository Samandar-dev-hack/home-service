import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.factory';
import { resetDb } from './helpers/db';
import { customerA, customerB, masterA, signedIn } from './helpers/auth';
import { Account, adminAgent, approvedMaster, masterB, placeOrder } from './helpers/flow';

const UPLOAD_DIR = process.env.UPLOAD_DIR as string;
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(60, 2),
]);
const masterC = { phone: '+998905556677', password: 'parol12345', fullName: 'Sardor Toshev', role: 'MASTER' };
const PASSWORD = /^[abcdefghjkmnpqrstuvwxyz23456789]{10}$/;
const CHECKS = { passport: true, skill: true, contract: true };
const CHECKS_REQUIRED = { code: 'CHECKS_REQUIRED', message: 'Avval uchta tekshiruvni belgilang' };
const MASTER_SUSPENDED = { code: 'MASTER_SUSPENDED', message: "Usta to'xtatilgan. Avval qayta yoqing" };
const MASTER_NOT_ACTIVE = { code: 'MASTER_NOT_ACTIVE', message: "Faqat faol ustani to'xtatish mumkin" };
const MASTER_NOT_SUSPENDED = { code: 'MASTER_NOT_SUSPENDED', message: "Usta to'xtatilmagan" };
const REASON_INVALID = { code: 'REASON_INVALID', message: 'Sababni yozing (3–300 belgi)' };
const CHANGE_REQUIRED = { code: 'PASSWORD_CHANGE_REQUIRED', message: "Avval yangi parol o'rnating" };

function binary(test: request.Test): request.Test {
  return test.buffer(true).parse((response, done) => {
    const chunks: Buffer[] = [];
    response.on('data', (chunk: Buffer) => chunks.push(chunk));
    response.on('end', () => done(null, Buffer.concat(chunks)));
  });
}

describe('admin masters', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let chilonzor: number;
  let yunusobod: number;
  const prisma = new PrismaClient();

  function newMaster(patch: Record<string, unknown> = {}): Record<string, unknown> {
    return {
      fullName: '  Jasur Karimov ',
      phone: '90 111 22 33',
      categories: ['santexnika', 'elektr'],
      districtIds: [yunusobod, chilonzor],
      about: '  10 yillik tajriba ',
      checks: CHECKS,
      ...patch,
    };
  }

  async function addDocument(userId: number): Promise<number> {
    const profile = await prisma.masterProfile.findUniqueOrThrow({ where: { userId } });
    const dir = join(UPLOAD_DIR, 'masters', String(profile.id));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'pasport.png'), PNG);
    const document = await prisma.masterDocument.create({
      data: { masterProfileId: profile.id, fileName: 'pasport.png', mime: 'image/png', size: PNG.length },
    });
    return document.id;
  }

  async function statusOf(userId: number): Promise<string> {
    return (await prisma.masterProfile.findUniqueOrThrow({ where: { userId } })).status;
  }

  async function give(master: Account, customer: Account, status: 'ACCEPTED' | 'DONE_BY_MASTER') {
    const id = await placeOrder(customer.agent, chilonzor);
    await prisma.order.update({ where: { id }, data: { status, masterId: master.id } });
    return id;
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
    rmSync(UPLOAD_DIR, { recursive: true, force: true });
  });

  afterAll(async () => {
    rmSync(UPLOAD_DIR, { recursive: true, force: true });
    await app.close();
    await prisma.$disconnect();
  });

  it('lists every master, or the ones of one status, with the panel fields', async () => {
    const a = await signedIn(server, masterA);
    await a.agent
      .put('/api/master/profile')
      .send({ districtIds: [yunusobod, chilonzor], about: 'Tajribali' });
    await prisma.masterProfile.update({
      where: { userId: a.id },
      data: { categories: ['elektr', 'santexnika'], appliedAt: new Date('2026-12-10T00:00:00Z') },
    });
    const doc = await addDocument(a.id);
    const b = await approvedMaster(server, prisma, masterB, chilonzor);
    await prisma.masterProfile.update({
      where: { userId: b.id },
      data: { appliedAt: new Date('2026-12-11T00:00:00Z'), verifiedAt: new Date('2026-12-12T00:00:00Z') },
    });
    const c = await signedIn(server, masterC);
    await prisma.masterProfile.update({
      where: { userId: c.id },
      data: {
        status: 'SUSPENDED',
        appliedAt: new Date('2026-12-12T00:00:00Z'),
        suspendedAt: new Date('2026-12-20T00:00:00Z'),
        suspendReason: 'Shikoyatlar',
      },
    });
    const customer = await signedIn(server, customerA);
    await give(b, customer, 'ACCEPTED');
    await give(b, customer, 'ACCEPTED');
    await give(b, customer, 'DONE_BY_MASTER');
    const agent = await adminAgent(server, prisma);
    const pending = await agent.get('/api/admin/masters?status=PENDING');
    expect(pending.status).toBe(200);
    expect(pending.body).toEqual({
      masters: [
        {
          userId: a.id,
          fullName: 'Jasur Karimov',
          phone: masterA.phone,
          status: 'PENDING',
          categories: ['elektr', 'santexnika'],
          districtIds: [chilonzor, yunusobod].sort((x, y) => x - y),
          about: 'Tajribali',
          homeRegion: null,
          homeDistrict: null,
          homeAddress: null,
          documents: [{ id: doc }],
          appliedAt: '2026-12-10T00:00:00.000Z',
          rating: { average: null, count: 0 },
          verifiedAt: null,
          suspendedAt: null,
          suspendReason: null,
          activeOrders: 0,
          subscription: { enabled: true, until: expect.any(String), active: true, daysLeft: 30 },
          createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
        },
      ],
    });
    const all = await agent.get('/api/admin/masters');
    expect(all.status).toBe(200);
    expect(all.body.masters.map((m: { userId: number }) => m.userId)).toEqual([a.id, b.id, c.id]);
    expect(all.body.masters[0]).toEqual(pending.body.masters[0]);
    expect(all.body.masters[1]).toMatchObject({
      status: 'APPROVED',
      verifiedAt: '2026-12-12T00:00:00.000Z',
      activeOrders: 2,
    });
    expect(all.body.masters[2]).toMatchObject({
      status: 'SUSPENDED',
      suspendedAt: '2026-12-20T00:00:00.000Z',
      suspendReason: 'Shikoyatlar',
      activeOrders: 0,
    });
    const ids = async (query: string) =>
      (await agent.get(`/api/admin/masters?${query}`)).body.masters.map((m: { userId: number }) => m.userId);
    expect(await ids('status=APPROVED')).toEqual([b.id]);
    expect(await ids('status=SUSPENDED')).toEqual([c.id]);
    expect(await ids('status=REJECTED')).toEqual([]);
    for (const query of ['status=pending', 'status=', 'status=ADMIN', 'status=PENDING&status=APPROVED']) {
      const bad = await agent.get(`/api/admin/masters?${query}`);
      expect(bad.status).toBe(400);
      expect(bad.body).toMatchObject({ code: 'BAD_REQUEST' });
    }
  });

  it('finds masters by name or phone digits, within a status when one is given', async () => {
    const a = await signedIn(server, masterA);
    const b = await approvedMaster(server, prisma, masterB, chilonzor);
    await signedIn(server, customerB);
    const agent = await adminAgent(server, prisma);
    const ids = async (query: Record<string, string>) =>
      (await agent.get('/api/admin/masters').query(query)).body.masters.map(
        (m: { userId: number }) => m.userId,
      );
    expect(await ids({ q: 'jasur' })).toEqual([a.id]);
    expect(await ids({ q: '  ALIYEV ' })).toEqual([b.id]);
    expect(await ids({ q: '90 333-44' })).toEqual([b.id]);
    expect(await ids({ q: '+998 90 111' })).toEqual([a.id]);
    expect(await ids({ q: 'r' })).toEqual([a.id, b.id]);
    expect(await ids({ q: 'r', status: 'APPROVED' })).toEqual([b.id]);
    expect(await ids({ q: 'jasur', status: 'APPROVED' })).toEqual([]);
    expect(await ids({ q: 'Admin' })).toEqual([]);
    expect(await ids({ q: '   ' })).toEqual([a.id, b.id]);
    const long = await agent.get('/api/admin/masters').query({ q: 'a'.repeat(51) });
    expect(long.status).toBe(400);
    expect(long.body).toMatchObject({ code: 'BAD_REQUEST' });
    expect((await agent.get('/api/admin/masters?q=a&q=b')).status).toBe(400);
  });

  it('puts the earliest applications first and the ones without an application last', async () => {
    const late = await signedIn(server, masterA);
    const none = await signedIn(server, masterB);
    const early = await signedIn(server, masterC);
    await prisma.masterProfile.update({
      where: { userId: late.id },
      data: { appliedAt: new Date('2026-12-10T00:00:00Z') },
    });
    await prisma.masterProfile.update({
      where: { userId: early.id },
      data: { appliedAt: new Date('2026-12-09T00:00:00Z') },
    });
    const agent = await adminAgent(server, prisma);
    const res = await agent.get('/api/admin/masters');
    expect(res.body.masters.map((m: { userId: number }) => m.userId)).toEqual([early.id, late.id, none.id]);
  });

  it('shows one master', async () => {
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const customer = await signedIn(server, customerA);
    await give(master, customer, 'ACCEPTED');
    const agent = await adminAgent(server, prisma);
    const res = await agent.get(`/api/admin/masters/${master.id}`);
    expect(res.status).toBe(200);
    expect(Object.keys(res.body)).toEqual(['master']);
    expect(res.body.master).toEqual({
      ...(await agent.get('/api/admin/masters')).body.masters[0],
      payments: [],
    });
    expect(res.body.master).toMatchObject({ userId: master.id, status: 'APPROVED', activeOrders: 1 });
  });

  it('registers a verified master and shows the password once', async () => {
    const agent = await adminAgent(server, prisma);
    const res = await agent.post('/api/admin/masters').send(newMaster());
    expect(res.status).toBe(201);
    expect(Object.keys(res.body).sort()).toEqual(['master', 'password']);
    expect(res.body.password).toMatch(PASSWORD);
    const { master, password } = res.body;
    expect(master).toEqual({
      userId: expect.any(Number),
      fullName: 'Jasur Karimov',
      phone: '+998901112233',
      status: 'APPROVED',
      categories: ['elektr', 'santexnika'],
      districtIds: [chilonzor, yunusobod].sort((x, y) => x - y),
      about: '10 yillik tajriba',
      homeRegion: null,
          homeDistrict: null,
      homeAddress: null,
      documents: [],
      appliedAt: expect.any(String),
      rating: { average: null, count: 0 },
      verifiedAt: expect.any(String),
      suspendedAt: null,
      suspendReason: null,
      activeOrders: 0,
      subscription: { enabled: true, until: null, active: false, daysLeft: 0 },
      createdAt: expect.any(String),
    });
    expect(master.verifiedAt).toBe(master.appliedAt);
    const row = await prisma.user.findUniqueOrThrow({ where: { id: master.userId } });
    expect(row).toMatchObject({ role: 'MASTER', mustChangePassword: true, sessionVersion: 0 });
    expect(row.passwordHash).not.toContain(password);
    expect(JSON.stringify((await agent.get(`/api/admin/masters/${master.userId}`)).body)).not.toContain(
      password,
    );
    const session = request.agent(server);
    const login = await session.post('/api/auth/login').send({ phone: '+998901112233', password });
    expect(login.status).toBe(200);
    expect(login.body.user).toEqual({
      id: master.userId,
      phone: '+998901112233',
      fullName: 'Jasur Karimov',
      role: 'MASTER',
      masterStatus: 'APPROVED',
      mustChangePassword: true,
    });
    const held = await session.get('/api/master/orders/available');
    expect(held.status).toBe(403);
    expect(held.body).toEqual(CHANGE_REQUIRED);
    const changed = await session
      .post('/api/auth/change-password')
      .send({ currentPassword: password, newPassword: 'usta-paroli-7' });
    expect(changed.status).toBe(200);
    expect(changed.body.user.mustChangePassword).toBe(false);
    expect((await session.get('/api/master/orders/available')).status).toBe(200);
    const second = await agent.post('/api/admin/masters').send(newMaster({ phone: '+998903334455' }));
    expect(second.status).toBe(201);
    expect(second.body.password).not.toBe(password);
    const plain = await agent
      .post('/api/admin/masters')
      .send(newMaster({ phone: '+998905556677', about: undefined, categories: ['santexnika'] }));
    expect(plain.status).toBe(201);
    expect(plain.body.master).toMatchObject({ about: '', categories: ['santexnika'] });
    const tiler = await agent
      .post('/api/admin/masters')
      .send(newMaster({ phone: '+998907778899', categories: ['kafel', 'elektr'] }));
    expect(tiler.status).toBe(201);
    expect(tiler.body.master).toMatchObject({ categories: ['elektr', 'kafel'] });
  });

  it('does not register a master until all three checks are ticked', async () => {
    const agent = await adminAgent(server, prisma);
    for (const checks of [
      undefined,
      null,
      {},
      { passport: true, skill: true },
      { passport: true, skill: true, contract: false },
      { passport: false, skill: true, contract: true },
      { passport: true, skill: 'true', contract: true },
      { passport: 1, skill: 1, contract: 1 },
      [true, true, true],
      true,
    ]) {
      const res = await agent.post('/api/admin/masters').send(newMaster({ checks }));
      expect(res.status).toBe(400);
      expect(res.body).toEqual(CHECKS_REQUIRED);
    }
    expect(await prisma.user.count({ where: { role: 'MASTER' } })).toBe(0);
  });

  it('refuses a taken phone and invalid master fields', async () => {
    await signedIn(server, customerA);
    await signedIn(server, masterB);
    const agent = await adminAgent(server, prisma);
    for (const phone of [customerA.phone, '90 123 45 67', masterB.phone, '+998907770000']) {
      const taken = await agent.post('/api/admin/masters').send(newMaster({ phone }));
      expect(taken.status).toBe(409);
      expect(taken.body).toEqual({ code: 'PHONE_TAKEN', message: "Bu raqam ro'yxatdan o'tgan" });
    }
    const cases: Array<[Record<string, unknown>, string]> = [
      [{ phone: '+7 901 234 56 78' }, 'PHONE_INVALID'],
      [{ phone: 901112233 }, 'PHONE_INVALID'],
      [{ phone: undefined }, 'PHONE_INVALID'],
      [{ fullName: 'A' }, 'NAME_INVALID'],
      [{ fullName: 'A'.repeat(81) }, 'NAME_INVALID'],
      [{ fullName: undefined }, 'NAME_INVALID'],
      [{ categories: [] }, 'CATEGORY_INVALID'],
      [{ categories: ['gaz'] }, 'CATEGORY_INVALID'],
      [{ categories: undefined }, 'CATEGORY_INVALID'],
      [{ districtIds: [] }, 'DISTRICTS_INVALID'],
      [{ districtIds: [999999] }, 'DISTRICTS_INVALID'],
      [{ districtIds: [chilonzor, chilonzor] }, 'DISTRICTS_INVALID'],
      [{ districtIds: undefined }, 'DISTRICTS_INVALID'],
      [{ about: 'x'.repeat(501) }, 'BAD_REQUEST'],
      [{ about: 12 }, 'BAD_REQUEST'],
    ];
    for (const [patch, code] of cases) {
      const res = await agent.post('/api/admin/masters').send(newMaster(patch));
      expect({ patch, status: res.status, code: res.body.code }).toEqual({ patch, status: 400, code });
      expect(typeof res.body.message).toBe('string');
    }
    expect((await agent.post('/api/admin/masters').send([])).status).toBe(400);
    expect(await prisma.user.count({ where: { role: 'MASTER' } })).toBe(1);
    expect(await prisma.masterProfile.count()).toBe(1);
  });

  it('lets the admin change the name and the categories of a master', async () => {
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const agent = await adminAgent(server, prisma);
    const res = await agent
      .patch(`/api/admin/masters/${master.id}`)
      .send({ fullName: '  Jasurbek Karimov ', categories: ['santexnika', 'elektr'] });
    expect(res.status).toBe(200);
    expect(res.body.master).toMatchObject({
      userId: master.id,
      fullName: 'Jasurbek Karimov',
      categories: ['elektr', 'santexnika'],
      status: 'APPROVED',
      districtIds: [chilonzor],
    });
    expect((await master.agent.get('/api/auth/me')).body.user.fullName).toBe('Jasurbek Karimov');
    const narrowed = await agent
      .patch(`/api/admin/masters/${master.id}`)
      .send({ categories: ['santexnika'] });
    expect(narrowed.body.master).toMatchObject({ fullName: 'Jasurbek Karimov', categories: ['santexnika'] });
    const renamed = await agent.patch(`/api/admin/masters/${master.id}`).send({ fullName: 'Jasur Karimov' });
    expect(renamed.body.master).toMatchObject({ fullName: 'Jasur Karimov', categories: ['santexnika'] });
    const same = await agent.patch(`/api/admin/masters/${master.id}`).send({ phone: '+998900000000' });
    expect(same.status).toBe(200);
    expect(same.body.master).toEqual(renamed.body.master);
    for (const [body, code] of [
      [{ fullName: 'A' }, 'NAME_INVALID'],
      [{ fullName: null }, 'NAME_INVALID'],
      [{ categories: [] }, 'CATEGORY_INVALID'],
      [{ categories: ['gaz'] }, 'CATEGORY_INVALID'],
      [{ categories: null }, 'CATEGORY_INVALID'],
      [{ fullName: 'Yangi Ism', categories: 'elektr' }, 'CATEGORY_INVALID'],
    ] as const) {
      const bad = await agent.patch(`/api/admin/masters/${master.id}`).send(body);
      expect({ body, status: bad.status, code: bad.body.code }).toEqual({ body, status: 400, code });
    }
    expect((await agent.get(`/api/admin/masters/${master.id}`)).body.master).toEqual({
      ...renamed.body.master,
      payments: [],
    });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: master.id } })).phone).toBe(masterA.phone);
  });

  it('approves an application only with the three checks and marks the master verified', async () => {
    const master = await signedIn(server, masterA);
    const agent = await adminAgent(server, prisma);
    for (const body of [undefined, {}, { checks: { passport: true, skill: true, contract: false } }]) {
      const res = await agent.post(`/api/admin/masters/${master.id}/approve`).send(body);
      expect(res.status).toBe(400);
      expect(res.body).toEqual(CHECKS_REQUIRED);
    }
    expect(await statusOf(master.id)).toBe('PENDING');
    const approved = await agent.post(`/api/admin/masters/${master.id}/approve`).send({ checks: CHECKS });
    expect(approved.status).toBe(200);
    expect(approved.body.master).toMatchObject({
      userId: master.id,
      status: 'APPROVED',
      verifiedAt: expect.any(String),
    });
    const me = await master.agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.masterStatus).toBe('APPROVED');
    expect((await master.agent.get('/api/master/orders/available')).status).toBe(200);
    const rejected = await agent.post(`/api/admin/masters/${master.id}/reject`);
    expect(rejected.status).toBe(200);
    expect(rejected.body.master.status).toBe('REJECTED');
    expect((await master.agent.get('/api/auth/me')).body.user.masterStatus).toBe('REJECTED');
    expect((await master.agent.get('/api/master/orders/available')).status).toBe(403);
    expect((await master.agent.get('/api/master/profile')).body.profile.status).toBe('REJECTED');
    const again = await agent.post(`/api/admin/masters/${master.id}/approve`).send({ checks: CHECKS });
    expect(again.body.master.status).toBe('APPROVED');
  });

  it('verifies a master who was approved before the checks existed', async () => {
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const agent = await adminAgent(server, prisma);
    expect((await agent.get(`/api/admin/masters/${master.id}`)).body.master.verifiedAt).toBeNull();
    const res = await agent.post(`/api/admin/masters/${master.id}/approve`).send({ checks: CHECKS });
    expect(res.status).toBe(200);
    expect(res.body.master).toMatchObject({ status: 'APPROVED', verifiedAt: expect.any(String) });
    expect((await master.agent.get('/api/auth/me')).status).toBe(200);
  });

  it('suspends an active master: orders go back, the session ends, no new work', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const statuses = ['ACCEPTED', 'ACCEPTED', 'DONE_BY_MASTER'] as const;
    const orders: number[] = [];
    for (const status of statuses) {
      const id = await placeOrder(customer.agent, chilonzor);
      await prisma.order.update({
        where: { id },
        data: { status, masterId: master.id, etaMinutes: 20, etaSetAt: new Date() },
      });
      orders.push(id);
    }
    const agent = await adminAgent(server, prisma);
    expect((await agent.get(`/api/admin/masters/${master.id}`)).body.master.activeOrders).toBe(2);
    for (const body of [
      undefined,
      {},
      { reason: 'ab' },
      { reason: '   ab   ' },
      { reason: 'x'.repeat(301) },
      { reason: 12345 },
      { reason: null },
    ]) {
      const bad = await agent.post(`/api/admin/masters/${master.id}/suspend`).send(body);
      expect(bad.status).toBe(400);
      expect(bad.body).toEqual(REASON_INVALID);
    }
    expect(await statusOf(master.id)).toBe('APPROVED');
    expect((await master.agent.get('/api/auth/me')).status).toBe(200);

    await prisma.order.update({
      where: { id: orders[0] },
      data: {
        quoteAmount: 250000,
        quoteNote: 'Sim almashtirish',
        quoteStatus: 'SENT',
        quoteSentAt: new Date(),
      },
    });

    const res = await agent
      .post(`/api/admin/masters/${master.id}/suspend`)
      .send({ reason: '  Mijozlar shikoyat qildi ' });
    expect(res.status).toBe(200);
    expect(res.body.master).toMatchObject({
      userId: master.id,
      status: 'SUSPENDED',
      suspendedAt: expect.any(String),
      suspendReason: 'Mijozlar shikoyat qildi',
      activeOrders: 0,
    });

    for (const id of orders.slice(0, 2)) {
      const order = await prisma.order.findUniqueOrThrow({ where: { id } });
      expect(order).toMatchObject({
        status: 'NEW',
        masterId: null,
        etaMinutes: null,
        etaSetAt: null,
        quoteAmount: null,
        quoteNote: null,
        quoteStatus: null,
        quoteSentAt: null,
      });
      const events = await prisma.orderEvent.findMany({ where: { orderId: id }, orderBy: { id: 'asc' } });
      expect(events.at(-1)).toMatchObject({ status: 'NEW', actorId: null, note: 'master-suspended' });
    }
    const done = await prisma.order.findUniqueOrThrow({ where: { id: orders[2] } });
    expect(done).toMatchObject({ status: 'DONE_BY_MASTER', masterId: master.id });
    expect(await prisma.orderEvent.count({ where: { orderId: orders[2], note: 'master-suspended' } })).toBe(
      0,
    );

    const old = await master.agent.get('/api/auth/me');
    expect(old.status).toBe(401);
    expect(old.body).toMatchObject({ code: 'UNAUTHENTICATED' });
    expect((await master.agent.get('/api/master/orders/available')).status).toBe(401);
    const login = await request(server)
      .post('/api/auth/login')
      .send({ phone: masterA.phone, password: masterA.password });
    expect(login.status).toBe(403);
    expect(login.body).toMatchObject({ code: 'ACCOUNT_SUSPENDED' });

    const candidates = await agent.get(`/api/admin/orders/${orders[0]}/candidates`);
    expect(candidates.body).toEqual({ masters: [] });
    const assign = await agent.post(`/api/admin/orders/${orders[0]}/assign`).send({ masterId: master.id });
    expect(assign.status).toBe(409);
    expect(assign.body).toMatchObject({ code: 'MASTER_NOT_ELIGIBLE' });
    expect((await customer.agent.post(`/api/orders/${orders[2]}/confirm`)).status).toBe(200);
  });

  it('suspends only an active master and refuses to approve or reject a suspended one', async () => {
    const master = await signedIn(server, masterA);
    const agent = await adminAgent(server, prisma);
    const suspend = () => agent.post(`/api/admin/masters/${master.id}/suspend`).send({ reason: 'Sabab bor' });
    for (const status of ['PENDING', 'REJECTED', 'SUSPENDED'] as const) {
      await prisma.masterProfile.update({ where: { userId: master.id }, data: { status } });
      const res = await suspend();
      expect(res.status).toBe(409);
      expect(res.body).toEqual(MASTER_NOT_ACTIVE);
      expect(await statusOf(master.id)).toBe(status);
    }
    await prisma.masterProfile.update({ where: { userId: master.id }, data: { status: 'APPROVED' } });
    expect((await master.agent.get('/api/auth/me')).status).toBe(200);
    expect((await suspend()).status).toBe(200);
    for (const [action, body] of [
      ['approve', { checks: CHECKS }],
      ['reject', {}],
    ] as const) {
      const res = await agent.post(`/api/admin/masters/${master.id}/${action}`).send(body);
      expect(res.status).toBe(409);
      expect(res.body).toEqual(MASTER_SUSPENDED);
    }
    expect(await prisma.masterProfile.findUniqueOrThrow({ where: { userId: master.id } })).toMatchObject({
      status: 'SUSPENDED',
      suspendReason: 'Sabab bor',
    });
  });

  it('resumes a suspended master, who can sign in and work again', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    await prisma.masterProfile.update({
      where: { userId: master.id },
      data: { verifiedAt: new Date('2026-12-12T00:00:00Z') },
    });
    const agent = await adminAgent(server, prisma);
    for (const status of ['APPROVED', 'PENDING', 'REJECTED'] as const) {
      await prisma.masterProfile.update({ where: { userId: master.id }, data: { status } });
      const res = await agent.post(`/api/admin/masters/${master.id}/resume`);
      expect(res.status).toBe(409);
      expect(res.body).toEqual(MASTER_NOT_SUSPENDED);
      expect(await statusOf(master.id)).toBe(status);
    }
    await prisma.masterProfile.update({ where: { userId: master.id }, data: { status: 'APPROVED' } });
    await agent.post(`/api/admin/masters/${master.id}/suspend`).send({ reason: 'Vaqtincha' });
    const res = await agent.post(`/api/admin/masters/${master.id}/resume`);
    expect(res.status).toBe(200);
    expect(res.body.master).toMatchObject({
      userId: master.id,
      status: 'APPROVED',
      suspendedAt: null,
      suspendReason: null,
      verifiedAt: '2026-12-12T00:00:00.000Z',
    });
    expect((await master.agent.get('/api/auth/me')).status).toBe(401);
    const session = request.agent(server);
    const login = await session
      .post('/api/auth/login')
      .send({ phone: masterA.phone, password: masterA.password });
    expect(login.status).toBe(200);
    expect(login.body.user.masterStatus).toBe('APPROVED');
    const orderId = await placeOrder(customer.agent, chilonzor);
    const available = await session.get('/api/master/orders/available');
    expect(available.body.orders.map((o: { id: number }) => o.id)).toEqual([orderId]);
    expect((await session.post(`/api/master/orders/${orderId}/take`)).status).toBe(200);
  });

  it('answers 404 for a customer, an admin or an unknown user', async () => {
    const customer = await signedIn(server, customerA);
    const agent = await adminAgent(server, prisma);
    const adminId = (await prisma.user.findFirstOrThrow({ where: { role: 'ADMIN' } })).id;
    for (const id of [customer.id, adminId, 999999, 'abc', '0']) {
      for (const res of [
        await agent.get(`/api/admin/masters/${id}`),
        await agent.patch(`/api/admin/masters/${id}`).send({ fullName: 'Yangi Ism' }),
        await agent.post(`/api/admin/masters/${id}/approve`).send({ checks: CHECKS }),
        await agent.post(`/api/admin/masters/${id}/reject`),
        await agent.post(`/api/admin/masters/${id}/suspend`).send({ reason: 'Sabab bor' }),
        await agent.post(`/api/admin/masters/${id}/resume`),
      ]) {
        expect(res.status).toBe(404);
        expect(res.body).toMatchObject({ code: 'NOT_FOUND' });
      }
    }
    expect((await prisma.user.findUniqueOrThrow({ where: { id: customer.id } })).fullName).toBe(
      customerA.fullName,
    );
    expect((await customer.agent.get('/api/auth/me')).status).toBe(200);
  });

  it('shows an old master document to the admin only', async () => {
    const master = await signedIn(server, masterA);
    const other = await signedIn(server, masterB);
    const docId = await addDocument(master.id);
    const agent = await adminAgent(server, prisma);
    const res = await binary(agent.get(`/api/admin/masters/${master.id}/documents/${docId}`));
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['cache-control']).toBe('private, max-age=3600');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect((res.body as Buffer).equals(PNG)).toBe(true);
    for (const path of [
      `/api/admin/masters/${other.id}/documents/${docId}`,
      `/api/admin/masters/${master.id}/documents/999999`,
      `/api/admin/masters/abc/documents/${docId}`,
    ]) {
      expect((await agent.get(path)).status).toBe(404);
    }
    for (const outsider of [master.agent, other.agent]) {
      const denied = await outsider.get(`/api/admin/masters/${master.id}/documents/${docId}`);
      expect(denied.status).toBe(403);
      expect(denied.body).toMatchObject({ code: 'FORBIDDEN' });
    }
  });

  it('keeps every master route for the admin alone', async () => {
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const customer = await signedIn(server, customerA);
    const calls = (client: ReturnType<typeof request.agent>) => [
      () => client.get('/api/admin/masters'),
      () => client.get(`/api/admin/masters/${master.id}`),
      () => client.post('/api/admin/masters').send(newMaster({ phone: '+998909990011' })),
      () => client.patch(`/api/admin/masters/${master.id}`).send({ fullName: 'Boshqa Ism' }),
      () => client.post(`/api/admin/masters/${master.id}/approve`).send({ checks: CHECKS }),
      () => client.post(`/api/admin/masters/${master.id}/reject`),
      () => client.post(`/api/admin/masters/${master.id}/suspend`).send({ reason: 'Sabab bor' }),
      () => client.post(`/api/admin/masters/${master.id}/resume`),
    ];
    for (const outsider of [master.agent, customer.agent]) {
      for (const call of calls(outsider)) {
        const res = await call();
        expect(res.status).toBe(403);
        expect(res.body).toMatchObject({ code: 'FORBIDDEN' });
      }
    }
    for (const call of calls(request.agent(server))) {
      const res = await call();
      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({ code: 'UNAUTHENTICATED' });
    }
    expect(await prisma.user.count({ where: { role: 'MASTER' } })).toBe(1);
    expect(await prisma.masterProfile.findUniqueOrThrow({ where: { userId: master.id } })).toMatchObject({
      status: 'APPROVED',
      verifiedAt: null,
    });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: master.id } })).fullName).toBe(
      masterA.fullName,
    );
  });
});
