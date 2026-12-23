import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { createApp } from '../src/app.factory';
import { ensureAdmin } from '../src/admin/ensure-admin';
import { resetDb } from './helpers/db';
import { customerA, customerB, masterA, signedIn } from './helpers/auth';

type Agent = ReturnType<typeof request.agent>;

const admin = { phone: '+998907770000', password: 'admin-parol-1', fullName: 'Admin' };
const PASSWORD = /^[abcdefghjkmnpqrstuvwxyz23456789]{10}$/;

describe('admin users', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  const prisma = new PrismaClient();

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
  });

  beforeEach(async () => {
    await resetDb(prisma);
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('lists customers and masters, newest first, without admins', async () => {
    const a = await signedIn(server, customerA);
    const m = await signedIn(server, masterA);
    const b = await signedIn(server, customerB);
    await prisma.user.update({ where: { id: a.id }, data: { createdAt: new Date('2026-12-01T00:00:00Z') } });
    await prisma.user.update({ where: { id: m.id }, data: { createdAt: new Date('2026-12-02T00:00:00Z') } });
    const agent = await adminAgent();
    const res = await agent.get('/api/admin/users');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      users: [
        {
          id: b.id,
          fullName: customerB.fullName,
          phone: customerB.phone,
          role: 'CUSTOMER',
          createdAt: expect.any(String),
        },
        {
          id: m.id,
          fullName: masterA.fullName,
          phone: masterA.phone,
          role: 'MASTER',
          createdAt: '2026-12-02T00:00:00.000Z',
        },
        {
          id: a.id,
          fullName: customerA.fullName,
          phone: customerA.phone,
          role: 'CUSTOMER',
          createdAt: '2026-12-01T00:00:00.000Z',
        },
      ],
      counts: { all: 3, CUSTOMER: 2, MASTER: 1 },
    });
  });

  it('filters by role and counts the roles of the search result', async () => {
    const a = await signedIn(server, customerA);
    const m = await signedIn(server, masterA);
    const b = await signedIn(server, customerB);
    await prisma.user.update({ where: { id: a.id }, data: { createdAt: new Date('2026-12-01T00:00:00Z') } });
    const agent = await adminAgent();
    const masters = await agent.get('/api/admin/users').query({ role: 'MASTER' });
    expect(masters.body.users.map((u: { id: number }) => u.id)).toEqual([m.id]);
    expect(masters.body.counts).toEqual({ all: 3, CUSTOMER: 2, MASTER: 1 });
    const customers = await agent.get('/api/admin/users').query({ role: 'CUSTOMER', q: 'ali' });
    expect(customers.body.users.map((u: { id: number }) => u.id)).toEqual([b.id, a.id]);
    expect(customers.body.counts).toEqual({ all: 2, CUSTOMER: 2, MASTER: 0 });
    for (const role of ['ADMIN', 'master', '']) {
      const bad = await agent.get('/api/admin/users').query({ role });
      expect(bad.status).toBe(400);
      expect(bad.body).toMatchObject({ code: 'BAD_REQUEST' });
    }
  });

  it('finds users by phone digits or by name', async () => {
    const a = await signedIn(server, customerA);
    const m = await signedIn(server, masterA);
    const b = await signedIn(server, customerB);
    await prisma.user.update({ where: { id: a.id }, data: { createdAt: new Date('2026-12-01T00:00:00Z') } });
    await prisma.user.update({ where: { id: m.id }, data: { createdAt: new Date('2026-12-02T00:00:00Z') } });
    const agent = await adminAgent();
    const ids = async (q: string) =>
      (await agent.get('/api/admin/users').query({ q })).body.users.map((u: { id: number }) => u.id);
    expect(await ids('90 123-45')).toEqual([a.id]);
    expect(await ids('+998 90 765')).toEqual([b.id]);
    expect(await ids('111')).toEqual([m.id]);
    expect(await ids('jasur')).toEqual([m.id]);
    expect(await ids('  ALIYEV ')).toEqual([b.id, a.id]);
    expect(await ids('vali al')).toEqual([b.id]);
    expect(await ids('valiyev')).toEqual([a.id]);
    expect(await ids('ali')).toEqual([b.id, a.id]);
    expect(await ids('777')).toEqual([]);
    expect(await ids('Admin')).toEqual([]);
    expect(await ids('   ')).toEqual([b.id, m.id, a.id]);
    const long = await agent.get('/api/admin/users').query({ q: 'a'.repeat(51) });
    expect(long.status).toBe(400);
    expect(long.body).toMatchObject({ code: 'BAD_REQUEST' });
    const twice = await agent.get('/api/admin/users?q=a&q=b');
    expect(twice.status).toBe(400);
  });

  it('returns at most the newest 50 users', async () => {
    const customer = await signedIn(server, customerA);
    const { passwordHash } = await prisma.user.findUniqueOrThrow({ where: { id: customer.id } });
    await prisma.user.createMany({
      data: Array.from({ length: 55 }, (_, i) => ({
        phone: `+99890${String(1000000 + i)}`,
        passwordHash,
        fullName: `Mijoz ${i}`,
        role: 'CUSTOMER' as const,
        createdAt: new Date(Date.UTC(2026, 11, 1, 0, i)),
      })),
    });
    const agent = await adminAgent();
    const res = await agent.get('/api/admin/users');
    expect(res.body.users).toHaveLength(50);
    expect(res.body.users[0].phone).toBe(customerA.phone);
    expect(res.body.users[1].fullName).toBe('Mijoz 54');
  });

  it('gives a new password once, ends old sessions and lets the user in with it', async () => {
    const customer = await signedIn(server, customerA);
    const master = await signedIn(server, masterA);
    const agent = await adminAgent();
    for (const [account, body] of [
      [customer, customerA],
      [master, masterA],
    ] as const) {
      const res = await agent.post(`/api/admin/users/${account.id}/password`);
      expect(res.status).toBe(200);
      expect(Object.keys(res.body)).toEqual(['password']);
      expect(res.body.password).toMatch(PASSWORD);
      const old = await account.agent.get('/api/auth/me');
      expect(old.status).toBe(401);
      expect(old.body).toMatchObject({ code: 'UNAUTHENTICATED' });
      const oldPassword = await request(server)
        .post('/api/auth/login')
        .send({ phone: body.phone, password: body.password });
      expect(oldPassword.status).toBe(401);
      const fresh = request.agent(server);
      const login = await fresh
        .post('/api/auth/login')
        .send({ phone: body.phone, password: res.body.password });
      expect(login.status).toBe(200);
      expect(login.body.user.mustChangePassword).toBe(true);
      expect((await fresh.get('/api/auth/me')).body.user.mustChangePassword).toBe(true);
      const held = await fresh.get(body.role === 'MASTER' ? '/api/master/profile' : '/api/orders');
      expect(held.status).toBe(403);
      expect(held.body).toEqual({ code: 'PASSWORD_CHANGE_REQUIRED', message: "Avval yangi parol o'rnating" });
      const changed = await fresh
        .post('/api/auth/change-password')
        .send({ currentPassword: res.body.password, newPassword: 'ozimning-parolim' });
      expect(changed.status).toBe(200);
      expect(changed.body.user.mustChangePassword).toBe(false);
      expect((await fresh.get(body.role === 'MASTER' ? '/api/master/profile' : '/api/orders')).status).toBe(
        200,
      );
    }
    const first = await agent.post(`/api/admin/users/${customer.id}/password`);
    const second = await agent.post(`/api/admin/users/${customer.id}/password`);
    expect(first.body.password).not.toBe(second.body.password);
    expect((await agent.get('/api/admin/overview')).status).toBe(200);
  });

  it('does not reset the password of an admin or an unknown user', async () => {
    const agent = await adminAgent();
    const adminUser = await prisma.user.findFirstOrThrow({ where: { role: 'ADMIN' } });
    for (const id of [adminUser.id, 999999, 'abc', '0']) {
      const res = await agent.post(`/api/admin/users/${id}/password`);
      expect(res.status).toBe(404);
      expect(res.body).toEqual({ code: 'NOT_FOUND', message: 'Topilmadi' });
    }
    const after = await prisma.user.findUniqueOrThrow({ where: { id: adminUser.id } });
    expect(after.passwordHash).toBe(adminUser.passwordHash);
    expect(after.sessionVersion).toBe(adminUser.sessionVersion);
    expect((await agent.get('/api/admin/overview')).status).toBe(200);
  });
});
