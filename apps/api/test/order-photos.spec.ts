import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.factory';
import { orderDir } from '../src/common/uploads';
import { resetDb } from './helpers/db';
import { customerA, customerB, masterA, signedIn } from './helpers/auth';

type Agent = ReturnType<typeof request.agent>;

const UPLOAD_DIR = process.env.UPLOAD_DIR as string;
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60, 1)]);
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(60, 2),
]);
const WEBP = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.from([0x30, 0, 0, 0]),
  Buffer.from('WEBP'),
  Buffer.alloc(60, 3),
]);

describe('order photos', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let districtId: number;
  let keySeq = 0;
  const prisma = new PrismaClient();

  async function place(agent: Agent): Promise<number> {
    keySeq += 1;
    const res = await agent.post('/api/orders').send({
      serviceKey: 'elektrSocket',
      description: 'Rozetka kuydi',
      urgent: false,
      timeSlot: 'ASAP',
      clientKey: `photo-key-${keySeq}`,
      address: { districtId, street: 'Navoiy', house: '5' },
    });
    if (res.status !== 201) throw new Error(`order failed: ${res.status}`);
    return res.body.order.id;
  }

  function upload(agent: Agent, orderId: number | string, body: Buffer, type = 'image/jpeg') {
    return agent.post(`/api/orders/${orderId}/photos`).set('Content-Type', type).send(body);
  }

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    server = app.getHttpServer();
    districtId = (await prisma.district.findUniqueOrThrow({ where: { slug: 'olmazor' } })).id;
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

  it('keeps the photos of an order in one folder under the upload dir', () => {
    expect(orderDir(7)).toBe(join(UPLOAD_DIR, 'orders', '7'));
  });

  it('stores a JPEG, PNG and WEBP under a random name and lists them on the order', async () => {
    const { agent } = await signedIn(server, customerA);
    const orderId = await place(agent);
    const ids: number[] = [];
    for (const [body, type, mime] of [
      [JPEG, 'image/jpeg', 'image/jpeg'],
      [PNG, 'image/png', 'image/png'],
      [WEBP, 'image/webp', 'image/webp'],
    ] as const) {
      const res = await upload(agent, orderId, body, type);
      expect(res.status).toBe(201);
      expect(res.body).toEqual({ photo: { id: expect.any(Number) } });
      ids.push(res.body.photo.id);
      const row = await prisma.orderPhoto.findUniqueOrThrow({ where: { id: res.body.photo.id } });
      expect(row).toMatchObject({ orderId, mime, size: body.length });
      expect(row.fileName).toMatch(/^[0-9a-f-]{36}\.(jpg|png|webp)$/);
      const path = join(UPLOAD_DIR, 'orders', String(orderId), row.fileName);
      expect(existsSync(path)).toBe(true);
      expect(readFileSync(path).equals(body)).toBe(true);
    }
    expect(readdirSync(join(UPLOAD_DIR, 'orders', String(orderId)))).toHaveLength(3);
    const order = await agent.get(`/api/orders/${orderId}`);
    expect(order.body.order.photos).toEqual(ids.map((id) => ({ id })));
  });

  it('serves a photo to its owner with the stored type and a private cache header', async () => {
    const { agent } = await signedIn(server, customerA);
    const orderId = await place(agent);
    const created = await upload(agent, orderId, PNG, 'image/png');
    const res = await agent
      .get(`/api/orders/${orderId}/photos/${created.body.photo.id}`)
      .buffer(true)
      .parse((response, done) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () => done(null, Buffer.concat(chunks)));
      });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['cache-control']).toBe('private, max-age=3600');
    expect((res.body as Buffer).equals(PNG)).toBe(true);
  });

  it('hides photos and uploads from anyone but the owner', async () => {
    const a = await signedIn(server, customerA);
    const b = await signedIn(server, customerB);
    const orderId = await place(a.agent);
    const otherOrderId = await place(b.agent);
    const created = await upload(a.agent, orderId, JPEG);
    const foreignGet = await b.agent.get(`/api/orders/${orderId}/photos/${created.body.photo.id}`);
    expect(foreignGet.status).toBe(404);
    expect(foreignGet.body).toEqual({ code: 'NOT_FOUND', message: 'Topilmadi' });
    const wrongOrder = await b.agent.get(`/api/orders/${otherOrderId}/photos/${created.body.photo.id}`);
    expect(wrongOrder.status).toBe(404);
    const foreignPost = await upload(b.agent, orderId, JPEG);
    expect(foreignPost.status).toBe(404);
    expect(foreignPost.body).toMatchObject({ code: 'NOT_FOUND' });
    for (const path of [
      `/api/orders/abc/photos/1`,
      `/api/orders/${orderId}/photos/abc`,
      `/api/orders/${orderId}/photos/99999`,
    ]) {
      const res = await a.agent.get(path);
      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({ code: 'NOT_FOUND' });
    }
    const badId = await upload(a.agent, 'abc', JPEG);
    expect(badId.status).toBe(404);
    const anonymous = await upload(request.agent(server), orderId, JPEG);
    expect(anonymous.status).toBe(401);
    const master = await signedIn(server, masterA);
    const asMaster = await upload(master.agent, orderId, JPEG);
    expect(asMaster.status).toBe(403);
    expect(asMaster.body).toMatchObject({ code: 'FORBIDDEN' });
    expect(await prisma.orderPhoto.count()).toBe(1);
  });

  it('accepts at most 3 photos per order', async () => {
    const { agent } = await signedIn(server, customerA);
    const orderId = await place(agent);
    for (let i = 0; i < 3; i += 1) expect((await upload(agent, orderId, JPEG)).status).toBe(201);
    const res = await upload(agent, orderId, JPEG);
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ code: 'PHOTO_LIMIT', message: "Ko'pi bilan 3 ta rasm qo'shish mumkin" });
    expect(await prisma.orderPhoto.count()).toBe(3);
    expect(readdirSync(join(UPLOAD_DIR, 'orders', String(orderId)))).toHaveLength(3);
  });

  it('keeps the limit when photos arrive at the same time', async () => {
    const { agent } = await signedIn(server, customerA);
    const orderId = await place(agent);
    const results = await Promise.all([1, 2, 3, 4, 5].map(() => upload(agent, orderId, JPEG)));
    expect(results.filter((r) => r.status === 201)).toHaveLength(3);
    expect(results.filter((r) => r.status === 409)).toHaveLength(2);
    expect(await prisma.orderPhoto.count()).toBe(3);
    expect(readdirSync(join(UPLOAD_DIR, 'orders', String(orderId)))).toHaveLength(3);
  });

  it('rejects content that is not a JPEG, PNG or WEBP image', async () => {
    const { agent } = await signedIn(server, customerA);
    const orderId = await place(agent);
    const fakes: Array<[Buffer, string]> = [
      [Buffer.from('not an image at all'), 'image/jpeg'],
      [Buffer.from('GIF89a........'), 'image/png'],
      [
        Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVE'), Buffer.alloc(10)]),
        'image/webp',
      ],
      [Buffer.alloc(0), 'image/jpeg'],
      [JPEG, 'image/gif'],
      [JPEG, 'application/octet-stream'],
    ];
    for (const [body, type] of fakes) {
      const res = await upload(agent, orderId, body, type);
      expect({ type, status: res.status }).toEqual({ type, status: 400 });
      expect(res.body).toEqual({ code: 'PHOTO_INVALID', message: 'Faqat JPG, PNG yoki WEBP rasm yuklang' });
    }
    const json = await agent.post(`/api/orders/${orderId}/photos`).send({ photo: 'x' });
    expect(json.status).toBe(400);
    expect(json.body).toMatchObject({ code: 'PHOTO_INVALID' });
    expect(await prisma.orderPhoto.count()).toBe(0);
    expect(existsSync(join(UPLOAD_DIR, 'orders', String(orderId)))).toBe(false);
  });

  it('answers a photo over 5 MB with 413 PAYLOAD_TOO_LARGE', async () => {
    const { agent } = await signedIn(server, customerA);
    const orderId = await place(agent);
    const big = Buffer.concat([JPEG, Buffer.alloc(5 * 1024 * 1024)]);
    const res = await upload(agent, orderId, big);
    expect(res.status).toBe(413);
    expect(res.body).toEqual({ code: 'PAYLOAD_TOO_LARGE', message: "Yuborilgan ma'lumot juda katta" });
    expect(await prisma.orderPhoto.count()).toBe(0);
  });

  it('refuses photos once the master has finished or the order is closed', async () => {
    const { agent } = await signedIn(server, customerA);
    const orderId = await place(agent);
    for (const status of ['DONE_BY_MASTER', 'CONFIRMED', 'CANCELLED'] as const) {
      await prisma.order.update({ where: { id: orderId }, data: { status } });
      const res = await upload(agent, orderId, JPEG);
      expect(res.status).toBe(409);
      expect(res.body).toEqual({ code: 'PHOTO_LOCKED', message: "Rasm faqat yangi buyurtmaga qo'shiladi" });
    }
    expect(await prisma.orderPhoto.count()).toBe(0);
  });

  it('still takes the remaining photos when a master took the order during the upload', async () => {
    const { agent } = await signedIn(server, customerA);
    const orderId = await place(agent);
    await prisma.order.update({ where: { id: orderId }, data: { status: 'ACCEPTED' } });
    expect((await upload(agent, orderId, JPEG)).status).toBe(201);
    expect((await upload(agent, orderId, JPEG)).status).toBe(201);
    expect(await prisma.orderPhoto.count()).toBe(2);
  });

  it('refuses photos on a taken order placed more than 10 minutes ago', async () => {
    const { agent } = await signedIn(server, customerA);
    const orderId = await place(agent);
    await prisma.order.update({
      where: { id: orderId },
      data: { status: 'ACCEPTED', createdAt: new Date(Date.now() - 11 * 60 * 1000) },
    });
    expect((await upload(agent, orderId, JPEG)).status).toBe(409);
  });

  it('turns away a caller without a session before reading the body', async () => {
    const { agent } = await signedIn(server, customerA);
    const orderId = await place(agent);
    const res = await upload(request.agent(server), orderId, JPEG);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ code: 'UNAUTHENTICATED', message: 'Avval tizimga kiring' });
    expect(await prisma.orderPhoto.count()).toBe(0);
  });
});
