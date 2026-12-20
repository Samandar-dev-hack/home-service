import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.factory';
import { ensureAdmin } from '../src/admin/ensure-admin';
import { resetDb } from './helpers/db';
import { customerA, customerB, masterA, signedIn } from './helpers/auth';

type Agent = ReturnType<typeof request.agent>;
type Account = { agent: Agent; id: number };

const UPLOAD_DIR = process.env.UPLOAD_DIR as string;
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60, 1)]);
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(60, 2),
]);
const masterB = { phone: '+998903334455', password: 'parol12345', fullName: 'Bobur Aliyev', role: 'MASTER' };
const admin = { phone: '+998907770000', password: 'admin-parol-1', fullName: 'Admin' };
const WRONG_STATUS = { code: 'ORDER_WRONG_STATUS', message: "Buyurtma holati o'zgargan. Sahifani yangilang" };

describe('work photos', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let chilonzor: number;
  let keySeq = 0;
  const prisma = new PrismaClient();

  async function approvedMaster(body: typeof masterA): Promise<Account> {
    const account = await signedIn(server, body);
    const res = await account.agent
      .put('/api/master/profile')
      .send({ categories: ['elektr'], districtIds: [chilonzor], about: '' });
    if (res.status !== 200) throw new Error(`profile failed: ${res.status}`);
    await prisma.masterProfile.update({ where: { userId: account.id }, data: { status: 'APPROVED' } });
    return account;
  }

  async function inProgress(master: Account, customer: Account): Promise<number> {
    keySeq += 1;
    const placed = await customer.agent.post('/api/orders').send({
      serviceKey: 'elektrSocket',
      description: 'Rozetka kuydi',
      urgent: false,
      timeSlot: 'TODAY',
      clientKey: `work-key-${keySeq}`,
      address: { districtId: chilonzor, street: 'Bunyodkor', house: '12' },
    });
    const orderId = placed.body.order.id as number;
    await master.agent.post(`/api/master/orders/${orderId}/take`);
    await master.agent.post(`/api/master/orders/${orderId}/on-the-way`).send({ etaMinutes: 20 });
    const started = await master.agent.post(`/api/master/orders/${orderId}/start`);
    if (started.status !== 200) throw new Error(`start failed: ${started.status}`);
    return orderId;
  }

  function upload(agent: Agent, orderId: number | string, body: Buffer, type = 'image/jpeg') {
    return agent.post(`/api/master/orders/${orderId}/photos`).set('Content-Type', type).send(body);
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
    rmSync(UPLOAD_DIR, { recursive: true, force: true });
  });

  afterAll(async () => {
    rmSync(UPLOAD_DIR, { recursive: true, force: true });
    await app.close();
    await prisma.$disconnect();
  });

  it('stores up to 4 work photos while the work is in progress and lists them on every view', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(masterA);
    const orderId = await inProgress(master, customer);
    const ids: number[] = [];
    for (const [body, type] of [
      [JPEG, 'image/jpeg'],
      [PNG, 'image/png'],
      [JPEG, 'image/jpeg'],
      [JPEG, 'image/jpeg'],
    ] as const) {
      const res = await upload(master.agent, orderId, body, type);
      expect(res.status).toBe(201);
      expect(res.body).toEqual({ photo: { id: expect.any(Number) } });
      ids.push(res.body.photo.id);
    }
    const fifth = await upload(master.agent, orderId, JPEG);
    expect(fifth.status).toBe(409);
    expect(fifth.body).toEqual({ code: 'WORK_PHOTO_LIMIT', message: "Ko'pi bilan 4 ta ish rasmi" });
    const expected = ids.map((id) => ({ id }));
    const masterView = await master.agent.get(`/api/master/orders/${orderId}`);
    expect(masterView.body.order).toMatchObject({ workPhotos: expected, photos: [] });
    const customerView = await customer.agent.get(`/api/orders/${orderId}`);
    expect(customerView.body.order).toMatchObject({ workPhotos: expected, photos: [] });
    const adminView = await (await adminAgent()).get(`/api/admin/orders/${orderId}`);
    expect(adminView.body.order.workPhotos).toEqual(expected);
    expect(readdirSync(join(UPLOAD_DIR, 'orders', String(orderId)))).toHaveLength(4);
  });

  it('keeps the limit when work photos arrive at the same time', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(masterA);
    const orderId = await inProgress(master, customer);
    const results = await Promise.all(Array.from({ length: 6 }, () => upload(master.agent, orderId, JPEG)));
    expect(results.filter((res) => res.status === 201)).toHaveLength(4);
    expect(await prisma.orderWorkPhoto.count({ where: { orderId } })).toBe(4);
  });

  it('refuses work photos before the work starts and after it is done', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(masterA);
    const orderId = await inProgress(master, customer);
    for (const status of ['ON_THE_WAY', 'DONE_BY_MASTER', 'CANCELLED'] as const) {
      await prisma.order.update({ where: { id: orderId }, data: { status } });
      const res = await upload(master.agent, orderId, JPEG);
      expect(res.status).toBe(409);
      expect(res.body).toEqual(WRONG_STATUS);
    }
    expect(await prisma.orderWorkPhoto.count()).toBe(0);
  });

  it('accepts only JPEG, PNG or WEBP content', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(masterA);
    const orderId = await inProgress(master, customer);
    const res = await upload(master.agent, orderId, Buffer.from('not an image at all'), 'image/jpeg');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ code: 'PHOTO_INVALID', message: 'Faqat JPG, PNG yoki WEBP rasm yuklang' });
  });

  it('lets only the master of the order upload', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(masterA);
    const other = await approvedMaster(masterB);
    const orderId = await inProgress(master, customer);
    expect((await upload(other.agent, orderId, JPEG)).status).toBe(404);
    expect((await upload(customer.agent, orderId, JPEG)).status).toBe(403);
    expect((await upload(master.agent, 'abc', JPEG)).status).toBe(404);
    const anonymous = await request(server)
      .post(`/api/master/orders/${orderId}/photos`)
      .set('Content-Type', 'image/jpeg')
      .send(JPEG);
    expect(anonymous.status).toBe(401);
    expect(await prisma.orderWorkPhoto.count()).toBe(0);
  });

  it('serves a work photo to the master, the customer and the admin only', async () => {
    const customer = await signedIn(server, customerA);
    const stranger = await signedIn(server, customerB);
    const master = await approvedMaster(masterA);
    const other = await approvedMaster(masterB);
    const orderId = await inProgress(master, customer);
    const photoId = (await upload(master.agent, orderId, PNG, 'image/png')).body.photo.id as number;
    const masterUrl = `/api/master/orders/${orderId}/photos/${photoId}`;
    const customerUrl = `/api/orders/${orderId}/work-photos/${photoId}`;
    const adminUrl = `/api/admin/orders/${orderId}/work-photos/${photoId}`;
    for (const res of [
      await master.agent.get(masterUrl),
      await customer.agent.get(customerUrl),
      await (await adminAgent()).get(adminUrl),
    ]) {
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('image/png');
      expect(res.headers['cache-control']).toBe('private, max-age=3600');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(Buffer.compare(res.body as Buffer, PNG)).toBe(0);
    }
    for (const res of [
      await other.agent.get(masterUrl),
      await stranger.agent.get(customerUrl),
      await customer.agent.get(`/api/orders/${orderId}/photos/${photoId}`),
      await master.agent.get(`/api/master/orders/${orderId}/photos/${photoId + 1}`),
      await (await adminAgent()).get(`/api/admin/orders/${orderId + 1}/work-photos/${photoId}`),
    ]) {
      expect(res.status).toBe(404);
    }
    expect((await master.agent.get(customerUrl)).status).toBe(403);
    expect((await customer.agent.get(adminUrl)).status).toBe(403);
  });
});
