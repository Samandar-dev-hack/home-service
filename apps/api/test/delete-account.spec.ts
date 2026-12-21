import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.factory';
import { normalizePhone } from '../src/auth/phone';
import { resetDb } from './helpers/db';
import { customerA, masterA, registerUser, signedIn } from './helpers/auth';
import { adminAgent, approvedMaster, chilonzorId, confirmedOrder, placeOrder } from './helpers/flow';

const UPLOAD_DIR = process.env.UPLOAD_DIR as string;
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60, 1)]);
const DELETED_NAME = "O'chirilgan foydalanuvchi";
const BAD_CREDENTIALS = { code: 'BAD_CREDENTIALS', message: "Telefon yoki parol noto'g'ri" };
const HAS_ACTIVE = {
  code: 'ACCOUNT_HAS_ACTIVE_ORDERS',
  message: 'Avval faol buyurtmalarni yakunlang yoki bekor qiling',
};
const HAS_UNPAID_FEES = { code: 'ACCOUNT_HAS_UNPAID_FEES', message: "Avval platforma ulushini to'lang" };

describe('delete account', () => {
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
    rmSync(UPLOAD_DIR, { recursive: true, force: true });
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    rmSync(UPLOAD_DIR, { recursive: true, force: true });
  });

  function remove(agent: ReturnType<typeof request.agent>, password: unknown = customerA.password) {
    return agent.post('/api/auth/delete-account').send({ password });
  }

  it('deletes a customer: addresses go, the user is anonymized and signed out', async () => {
    const { agent, id } = await signedIn(server, customerA);
    await agent.post('/api/addresses').send({ districtId: chilonzor, street: 'Bunyodkor', house: '12' });
    const before = await prisma.user.findUniqueOrThrow({ where: { id } });

    const res = await remove(agent);
    expect(res.status).toBe(204);
    expect(res.headers['set-cookie'][0]).toMatch(/^hs_session=;/);

    const row = await prisma.user.findUniqueOrThrow({ where: { id } });
    expect(row.fullName).toBe(DELETED_NAME);
    expect(row.phone).toMatch(new RegExp(`^deleted-${id}-[0-9a-f]+$`));
    expect(normalizePhone(row.phone)).toBeNull();
    expect(row.sessionVersion).toBe(before.sessionVersion + 1);
    expect(row.deletedAt).toBeInstanceOf(Date);
    expect(row.passwordHash).not.toBe(before.passwordHash);
    expect(await bcrypt.compare(customerA.password, row.passwordHash)).toBe(false);
    expect(await prisma.address.count({ where: { userId: id } })).toBe(0);
  });

  it('ends the old session, refuses the old phone and lets the phone register again', async () => {
    const { agent, id } = await signedIn(server, customerA);
    const stale = request.agent(server);
    await stale.post('/api/auth/login').send({ phone: customerA.phone, password: customerA.password });
    expect((await remove(agent)).status).toBe(204);

    expect((await agent.get('/api/auth/me')).status).toBe(401);
    expect((await stale.get('/api/auth/me')).status).toBe(401);
    const login = await request(server)
      .post('/api/auth/login')
      .send({ phone: customerA.phone, password: customerA.password });
    expect(login.status).toBe(401);
    expect(login.body).toEqual(BAD_CREDENTIALS);

    const again = await registerUser(request(server), customerA);
    expect(again.status).toBe(201);
    expect(again.body.user.id).not.toBe(id);
  });

  it('refuses a wrong or missing password and changes nothing', async () => {
    const { agent, id } = await signedIn(server, customerA);
    for (const password of ['boshqa-parol', null, 42, 'a'.repeat(73)]) {
      const res = await remove(agent, password);
      expect(res.status).toBe(401);
      expect(res.body).toEqual(BAD_CREDENTIALS);
    }
    const row = await prisma.user.findUniqueOrThrow({ where: { id } });
    expect(row).toMatchObject({ fullName: customerA.fullName, phone: customerA.phone, deletedAt: null });
    expect((await agent.get('/api/auth/me')).status).toBe(200);
  });

  it('needs a session', async () => {
    const res = await remove(request.agent(server));
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHENTICATED');
  });

  it('refuses an admin', async () => {
    const agent = await adminAgent(server, prisma);
    const res = await agent.post('/api/auth/delete-account').send({ password: 'admin-parol-1' });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
    expect(await prisma.user.count({ where: { role: 'ADMIN', deletedAt: null } })).toBe(1);
  });

  it('refuses a customer with an open order until it is cancelled', async () => {
    const customer = await signedIn(server, customerA);
    const orderId = await placeOrder(customer.agent, chilonzor);
    for (const status of [
      'NEW',
      'ASSIGNED',
      'ACCEPTED',
      'ON_THE_WAY',
      'IN_PROGRESS',
      'DONE_BY_MASTER',
    ] as const) {
      await prisma.order.update({ where: { id: orderId }, data: { status } });
      const res = await remove(customer.agent);
      expect(res.status).toBe(409);
      expect(res.body).toEqual(HAS_ACTIVE);
    }
    expect((await prisma.user.findUniqueOrThrow({ where: { id: customer.id } })).deletedAt).toBeNull();
    await prisma.order.update({ where: { id: orderId }, data: { status: 'CANCELLED' } });
    expect((await remove(customer.agent)).status).toBe(204);
  });

  it('keeps past orders for the master, without the phone of the deleted customer', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await confirmedOrder(master, customer, chilonzor);
    await prisma.order.update({ where: { id: orderId }, data: { contactPhone: null } });

    expect((await remove(customer.agent)).status).toBe(204);

    const seen = await master.agent.get(`/api/master/orders/${orderId}`);
    expect(seen.status).toBe(200);
    expect(seen.body.order.status).toBe('CONFIRMED');
    expect(seen.body.order.customer).toEqual({ fullName: DELETED_NAME, phone: null });
    expect(await prisma.order.count({ where: { customerId: customer.id } })).toBe(1);
  });

  it('deletes a master: profile, districts and document files go, past orders stay', async () => {
    const customer = await signedIn(server, { ...customerA, phone: '+998935550011' });
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    await prisma.masterProfile.update({ where: { userId: master.id }, data: { status: 'PENDING' } });
    const upload = await master.agent
      .post('/api/master/documents')
      .set('Content-Type', 'image/jpeg')
      .send(JPEG);
    expect(upload.status).toBe(201);
    await prisma.masterProfile.update({ where: { userId: master.id }, data: { status: 'APPROVED' } });
    const profileId = (await prisma.masterProfile.findUniqueOrThrow({ where: { userId: master.id } })).id;
    const folder = join(UPLOAD_DIR, 'masters', String(profileId));
    expect(existsSync(folder)).toBe(true);
    const orderId = await confirmedOrder(master, customer, chilonzor);
    await prisma.order.update({ where: { id: orderId }, data: { feePaidAt: new Date() } });

    const res = await master.agent.post('/api/auth/delete-account').send({ password: masterA.password });
    expect(res.status).toBe(204);

    expect(await prisma.masterProfile.count({ where: { userId: master.id } })).toBe(0);
    expect(await prisma.masterDistrict.count({ where: { masterProfileId: profileId } })).toBe(0);
    expect(await prisma.masterDocument.count({ where: { masterProfileId: profileId } })).toBe(0);
    expect(existsSync(folder)).toBe(false);
    const row = await prisma.user.findUniqueOrThrow({ where: { id: master.id } });
    expect(row).toMatchObject({ fullName: DELETED_NAME, role: 'MASTER' });
    const order = await customer.agent.get(`/api/orders/${orderId}`);
    expect(order.body.order.master).toEqual({ fullName: DELETED_NAME, phone: null });
  });

  it('refuses a master with an order in work', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await placeOrder(customer.agent, chilonzor);
    await prisma.order.update({ where: { id: orderId }, data: { masterId: master.id } });
    for (const status of ['ASSIGNED', 'ACCEPTED', 'ON_THE_WAY', 'IN_PROGRESS', 'DONE_BY_MASTER'] as const) {
      await prisma.order.update({ where: { id: orderId }, data: { status } });
      const res = await master.agent.post('/api/auth/delete-account').send({ password: masterA.password });
      expect(res.status).toBe(409);
      expect(res.body).toEqual(HAS_ACTIVE);
    }
    await prisma.order.update({ where: { id: orderId }, data: { status: 'CANCELLED' } });
    const res = await master.agent.post('/api/auth/delete-account').send({ password: masterA.password });
    expect(res.status).toBe(204);
  });

  it('refuses a master with an unpaid platform fee until it is paid', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await confirmedOrder(master, customer, chilonzor);
    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(order.platformFee).toBeGreaterThan(0);
    expect(order.feePaidAt).toBeNull();

    const refused = await master.agent.post('/api/auth/delete-account').send({ password: masterA.password });
    expect(refused.status).toBe(409);
    expect(refused.body).toEqual(HAS_UNPAID_FEES);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: master.id } })).deletedAt).toBeNull();

    await prisma.order.update({ where: { id: orderId }, data: { feePaidAt: new Date() } });
    const res = await master.agent.post('/api/auth/delete-account').send({ password: masterA.password });
    expect(res.status).toBe(204);
  });

  it('waits for a running assignment and then refuses the master', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await placeOrder(customer.agent, chilonzor);
    let pending: Promise<request.Response> | undefined;
    await prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "MasterProfile" WHERE "userId" = ${master.id} FOR UPDATE`;
        pending = master.agent
          .post('/api/auth/delete-account')
          .send({ password: masterA.password })
          .then((res) => res);
        await new Promise((resolve) => setTimeout(resolve, 1500));
        await tx.order.update({ where: { id: orderId }, data: { masterId: master.id, status: 'ASSIGNED' } });
      },
      { timeout: 10_000 },
    );
    const res = await pending!;
    expect(res.status).toBe(409);
    expect(res.body).toEqual(HAS_ACTIVE);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: master.id } })).deletedAt).toBeNull();
  });

  it('shows deleted users in admin views without their placeholder phone', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await confirmedOrder(master, customer, chilonzor);
    await prisma.order.update({ where: { id: orderId }, data: { feePaidAt: new Date() } });
    const complained = await customer.agent
      .post(`/api/orders/${orderId}/complaint`)
      .send({ text: 'Usta kech keldi' });
    expect(complained.status).toBe(201);
    expect((await remove(customer.agent)).status).toBe(204);
    const gone = await master.agent.post('/api/auth/delete-account').send({ password: masterA.password });
    expect(gone.status).toBe(204);
    const admin = await adminAgent(server, prisma);
    const deleted = (id: number) => ({ id, fullName: DELETED_NAME, phone: null });

    const list = await admin.get('/api/admin/orders');
    expect(list.status).toBe(200);
    expect(list.body.orders[0]).toMatchObject({ customer: deleted(customer.id), master: deleted(master.id) });
    const detail = await admin.get(`/api/admin/orders/${orderId}`);
    expect(detail.body.order).toMatchObject({ customer: deleted(customer.id), master: deleted(master.id) });
    const payments = await admin.get('/api/admin/payments');
    expect(payments.status).toBe(200);
    expect(payments.body.masters[0].master).toEqual(deleted(master.id));
    const complaints = await admin.get('/api/admin/complaints');
    expect(complaints.status).toBe(200);
    expect(complaints.body.complaints[0]).toMatchObject({
      customer: deleted(customer.id),
      master: deleted(master.id),
    });
    expect(JSON.stringify([list.body, detail.body, payments.body, complaints.body])).not.toMatch(/deleted-/);
  });

  it('hides deleted users from the admin user list', async () => {
    const customer = await signedIn(server, customerA);
    expect((await remove(customer.agent)).status).toBe(204);
    const admin = await adminAgent(server, prisma);
    const list = await admin.get('/api/admin/users');
    expect(list.status).toBe(200);
    expect(list.body.users).toEqual([]);
    expect((await admin.post(`/api/admin/users/${customer.id}/password`)).status).toBe(404);
  });
});
