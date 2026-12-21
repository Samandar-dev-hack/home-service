import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { ensureAdmin } from '../src/admin/ensure-admin';
import { createApp } from '../src/app.factory';
import { resetDb } from './helpers/db';
import { customerA, masterA, signedIn } from './helpers/auth';

type Agent = ReturnType<typeof request.agent>;
type Account = { agent: Agent; id: number };

const admin = { phone: '+998907770001', password: 'admin-parol-1', fullName: 'Admin' };

describe('security fixes', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let chilonzor: number;
  let keySeq = 0;
  const prisma = new PrismaClient();

  async function place(agent: Agent): Promise<number> {
    keySeq += 1;
    const res = await agent.post('/api/orders').send({
      serviceKey: 'elektrSocket',
      description: 'Rozetka kuydi',
      urgent: false,
      timeSlot: 'TODAY',
      clientKey: `security-key-${keySeq}`,
      address: { districtId: chilonzor, street: 'Bunyodkor', house: '12', latitude: 41.28, longitude: 69.2 },
    });
    if (res.status !== 201) throw new Error(`order failed: ${res.status}`);
    return res.body.order.id as number;
  }

  async function approvedMaster(): Promise<Account> {
    const account = await signedIn(server, masterA);
    const res = await account.agent.put('/api/master/profile').send({ districtIds: [chilonzor], about: '' });
    if (res.status !== 200) throw new Error(`profile failed: ${res.status}`);
    await prisma.masterProfile.update({ where: { userId: account.id }, data: { status: 'APPROVED' } });
    return account;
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

  it('logout ends the session for good, so a copied cookie stops working', async () => {
    const { agent } = await signedIn(server, customerA);
    const me = await agent.get('/api/auth/me');
    const cookie = me.request.cookies;
    expect(me.status).toBe(200);
    expect((await agent.post('/api/auth/logout')).status).toBe(204);
    const replay = await request(server).get('/api/auth/me').set('Cookie', cookie);
    expect(replay.status).toBe(401);
  });

  it('logout without a session still answers 204', async () => {
    expect((await request(server).post('/api/auth/logout')).status).toBe(204);
    expect((await request(server).post('/api/auth/logout').set('Cookie', 'hs_session=garbage')).status).toBe(
      204,
    );
  });

  it('a master cannot give himself a new category through the profile', async () => {
    const master = await approvedMaster();
    const res = await master.agent
      .put('/api/master/profile')
      .send({ categories: ['elektr', 'santexnika'], districtIds: [chilonzor], about: '' });
    expect(res.status).toBe(200);
    expect(res.body.profile).toMatchObject({ status: 'APPROVED', categories: ['elektr'] });
  });

  it('an approved master may change districts and about without losing approval', async () => {
    const master = await approvedMaster();
    const yunusobod = (await prisma.district.findUniqueOrThrow({ where: { slug: 'yunusobod' } })).id;
    const res = await master.agent
      .put('/api/master/profile')
      .send({ districtIds: [chilonzor, yunusobod], about: 'Tajriba 5 yil' });
    expect(res.body.profile).toMatchObject({ status: 'APPROVED', about: 'Tajriba 5 yil' });
  });

  it('rejecting a master returns his active orders to other masters', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster();
    const orderId = await place(customer.agent);
    expect((await master.agent.post(`/api/master/orders/${orderId}/take`)).status).toBe(200);
    const adminSession = await adminAgent();
    expect((await adminSession.post(`/api/admin/masters/${master.id}/reject`)).status).toBe(200);
    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(order.status).toBe('NEW');
    expect(order.masterId).toBeNull();
    expect((await master.agent.get(`/api/master/orders/${orderId}`)).status).toBe(404);
    const events = await prisma.orderEvent.findMany({ where: { orderId }, orderBy: { id: 'asc' } });
    expect(events.at(-1)?.status).toBe('NEW');
  });

  it('a master no longer sees the address or phone once the customer cancels', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster();
    const orderId = await place(customer.agent);
    await master.agent.post(`/api/master/orders/${orderId}/take`);
    expect(
      (await customer.agent.post(`/api/orders/${orderId}/cancel`).send({ reason: 'Kerak emas' })).status,
    ).toBe(200);
    const res = await master.agent.get(`/api/master/orders/${orderId}`);
    expect(res.status).toBe(200);
    expect(res.body.order.status).toBe('CANCELLED');
    expect(res.body.order.addressText).toBeNull();
    expect(res.body.order.latitude).toBeNull();
    expect(res.body.order.longitude).toBeNull();
    expect(res.body.order.customer.phone).toBeNull();
  });
});
