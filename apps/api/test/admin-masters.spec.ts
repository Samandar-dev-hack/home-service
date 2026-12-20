import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { rmSync } from 'node:fs';
import request from 'supertest';
import { createApp } from '../src/app.factory';
import { ensureAdmin } from '../src/admin/ensure-admin';
import { resetDb } from './helpers/db';
import { customerA, masterA, signedIn } from './helpers/auth';

type Agent = ReturnType<typeof request.agent>;

const UPLOAD_DIR = process.env.UPLOAD_DIR as string;
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(60, 2),
]);
const masterB = { phone: '+998903334455', password: 'parol12345', fullName: 'Bobur Aliyev', role: 'MASTER' };
const masterC = { phone: '+998905556677', password: 'parol12345', fullName: 'Sardor Toshev', role: 'MASTER' };
const admin = { phone: '+998907770000', password: 'admin-parol-1', fullName: 'Admin' };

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

  it('lists masters by status with their application', async () => {
    const a = await signedIn(server, masterA);
    await a.agent
      .put('/api/master/profile')
      .send({
        categories: ['santexnika', 'elektr'],
        districtIds: [yunusobod, chilonzor],
        about: 'Tajribali',
      });
    const doc = await a.agent.post('/api/master/documents').set('Content-Type', 'image/png').send(PNG);
    const b = await signedIn(server, masterB);
    await prisma.masterProfile.update({ where: { userId: b.id }, data: { status: 'APPROVED' } });
    await signedIn(server, customerA);
    const agent = await adminAgent();
    const res = await agent.get('/api/admin/masters?status=PENDING');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      masters: [
        {
          userId: a.id,
          fullName: 'Jasur Karimov',
          phone: masterA.phone,
          status: 'PENDING',
          categories: ['elektr', 'santexnika'],
          districtIds: [chilonzor, yunusobod].sort((x, y) => x - y),
          about: 'Tajribali',
          documents: [{ id: doc.body.document.id }],
          appliedAt: expect.any(String),
          rating: { average: null, count: 0 },
        },
      ],
    });
    expect((await agent.get('/api/admin/masters')).body).toEqual(res.body);
    const approved = await agent.get('/api/admin/masters?status=APPROVED');
    expect(approved.body.masters.map((m: { userId: number }) => m.userId)).toEqual([b.id]);
    expect((await agent.get('/api/admin/masters?status=REJECTED')).body).toEqual({ masters: [] });
    for (const query of ['status=pending', 'status=', 'status=ADMIN', 'status=PENDING&status=APPROVED']) {
      const bad = await agent.get(`/api/admin/masters?${query}`);
      expect(bad.status).toBe(400);
      expect(bad.body).toMatchObject({ code: 'BAD_REQUEST' });
    }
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
    const agent = await adminAgent();
    const res = await agent.get('/api/admin/masters');
    expect(res.body.masters.map((m: { userId: number }) => m.userId)).toEqual([early.id, late.id, none.id]);
  });

  it('approves and rejects a master, and the master sees the new status at once', async () => {
    const master = await signedIn(server, masterA);
    await master.agent.put('/api/master/profile').send({ categories: ['elektr'], districtIds: [chilonzor] });
    const agent = await adminAgent();
    const approved = await agent.post(`/api/admin/masters/${master.id}/approve`);
    expect(approved.status).toBe(200);
    expect(approved.body.master).toMatchObject({
      userId: master.id,
      status: 'APPROVED',
      categories: ['elektr'],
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
  });

  it('answers 404 for a customer, an admin or an unknown user', async () => {
    const customer = await signedIn(server, customerA);
    const agent = await adminAgent();
    const adminId = (await prisma.user.findFirstOrThrow({ where: { role: 'ADMIN' } })).id;
    for (const id of [customer.id, adminId, 999999, 'abc', '0']) {
      for (const action of ['approve', 'reject']) {
        const res = await agent.post(`/api/admin/masters/${id}/${action}`);
        expect(res.status).toBe(404);
        expect(res.body).toMatchObject({ code: 'NOT_FOUND' });
      }
    }
  });

  it('shows a master document to the admin only', async () => {
    const master = await signedIn(server, masterA);
    const other = await signedIn(server, masterB);
    const doc = await master.agent.post('/api/master/documents').set('Content-Type', 'image/png').send(PNG);
    const docId = doc.body.document.id as number;
    const agent = await adminAgent();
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
    expect((await master.agent.get('/api/admin/masters')).status).toBe(403);
    expect((await master.agent.post(`/api/admin/masters/${master.id}/approve`)).status).toBe(403);
    expect((await prisma.masterProfile.findUniqueOrThrow({ where: { userId: master.id } })).status).toBe(
      'PENDING',
    );
  });
});
