import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { createApp } from '../src/app.factory';
import { ensureAdmin } from '../src/admin/ensure-admin';
import { resetDb } from './helpers/db';
import { createMaster, registerUser, signedIn } from './helpers/auth';

const validCustomer = {
  phone: '+998901234567',
  password: 'parol12345',
  fullName: 'Ali Valiyev',
  role: 'CUSTOMER',
};
const validMaster = {
  phone: '+998901112233',
  password: 'parol12345',
  fullName: 'Jasur Karimov',
  role: 'MASTER',
};
const secondMaster = {
  phone: '+998903334455',
  password: 'parol12345',
  fullName: 'Bobur Aliyev',
  role: 'MASTER',
};
const admin = { phone: '+998907770000', password: 'admin-parol-1', fullName: 'Admin' };
const FORBIDDEN_MESSAGE = "Bu sahifaga ruxsatingiz yo'q";

describe('admin', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  const prisma = new PrismaClient();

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

  it('refuses anonymous and non-admin callers', async () => {
    const anonymous = await request(server).get('/api/admin/overview');
    expect(anonymous.status).toBe(401);
    expect(anonymous.body).toMatchObject({ code: 'UNAUTHENTICATED' });
    const customer = request.agent(server);
    await registerUser(customer, validCustomer);
    const res = await customer.get('/api/admin/overview');
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ code: 'FORBIDDEN', message: FORBIDDEN_MESSAGE });
  });

  it('refuses a master', async () => {
    const master = (await signedIn(server, validMaster)).agent;
    const res = await master.get('/api/admin/overview');
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ code: 'FORBIDDEN', message: FORBIDDEN_MESSAGE });
  });

  it('counts customers, masters, pending masters and active subscriptions for the admin', async () => {
    await registerUser(request(server), validCustomer);
    await createMaster(validMaster);
    await createMaster(secondMaster);
    await prisma.masterProfile.updateMany({
      where: { user: { phone: secondMaster.phone } },
      data: { status: 'APPROVED' },
    });
    await prisma.masterProfile.updateMany({
      where: { user: { phone: validMaster.phone } },
      data: { subscribedUntil: new Date(Date.now() - 60_000) },
    });
    await ensureAdmin(prisma, admin);
    const agent = request.agent(server);
    await agent.post('/api/auth/login').send({ phone: admin.phone, password: admin.password });
    const res = await agent.get('/api/admin/overview');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      customers: 1,
      masters: 2,
      pendingMasters: 1,
      newOrders: 0,
      waitingOrders: 0,
      openComplaints: 0,
      activeSubscriptions: 1,
      subscriptionEnabled: true,
    });
  });

  it('does not let registration create an admin', async () => {
    const res = await request(server)
      .post('/api/auth/register')
      .send({ ...validCustomer, role: 'ADMIN' });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ code: 'ROLE_INVALID' });
    expect(await prisma.user.count()).toBe(0);
  });

  it('creates the admin once and never promotes an existing account', async () => {
    expect(await ensureAdmin(prisma, admin)).toBe('created');
    expect(await ensureAdmin(prisma, admin)).toBe('exists');
    expect(await prisma.user.count({ where: { role: 'ADMIN' } })).toBe(1);
    await registerUser(request(server), validCustomer);
    await expect(ensureAdmin(prisma, { ...admin, phone: '90 123 45 67' })).rejects.toThrow(
      'Bu raqam boshqa hisobga tegishli',
    );
    expect((await prisma.user.findUniqueOrThrow({ where: { phone: validCustomer.phone } })).role).toBe(
      'CUSTOMER',
    );
    expect(await prisma.user.count({ where: { role: 'ADMIN' } })).toBe(1);
  });

  it('keeps the password of an existing admin', async () => {
    await ensureAdmin(prisma, admin);
    expect(await ensureAdmin(prisma, { ...admin, password: 'boshqa-parol-9' })).toBe('exists');
    const agent = request.agent(server);
    expect(
      (await agent.post('/api/auth/login').send({ phone: admin.phone, password: admin.password })).status,
    ).toBe(200);
    expect(
      (await request(server).post('/api/auth/login').send({ phone: admin.phone, password: 'boshqa-parol-9' }))
        .status,
    ).toBe(401);
  });

  it('logs the admin in by phone and does not let anyone register that phone', async () => {
    await ensureAdmin(prisma, admin);
    const login = await request(server)
      .post('/api/auth/login')
      .send({ phone: '90 777 00 00', password: admin.password });
    expect(login.status).toBe(200);
    expect(login.body.user).toMatchObject({ phone: admin.phone, role: 'ADMIN' });
    const taken = await registerUser(request(server), { ...validCustomer, phone: admin.phone });
    expect(taken.status).toBe(409);
    expect(taken.body).toMatchObject({ code: 'PHONE_TAKEN' });
  });

  it('normalises the phone and rejects bad input', async () => {
    expect(await ensureAdmin(prisma, { ...admin, phone: '90 777 00 00' })).toBe('created');
    expect(await prisma.user.findFirstOrThrow({ where: { role: 'ADMIN' } })).toMatchObject({
      phone: '+998907770000',
    });
    await resetDb(prisma);
    await expect(ensureAdmin(prisma, { ...admin, phone: '12345' })).rejects.toThrow(
      "Telefon raqam noto'g'ri",
    );
    await expect(ensureAdmin(prisma, { ...admin, phone: '+7 901 234 56 78' })).rejects.toThrow(
      "Telefon raqam noto'g'ri",
    );
    await expect(ensureAdmin(prisma, { ...admin, password: 'qisqa' })).rejects.toThrow('Parol kamida 8');
    await expect(ensureAdmin(prisma, { ...admin, password: 'ё'.repeat(40) })).rejects.toThrow(
      'Parol juda uzun',
    );
    await expect(ensureAdmin(prisma, { ...admin, fullName: ' ' })).rejects.toThrow('Ismingizni kiriting');
    expect(await prisma.user.count()).toBe(0);
  });
});
