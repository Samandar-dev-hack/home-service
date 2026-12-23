import { INestApplication } from '@nestjs/common';
import { PrismaClient, Service } from '@prisma/client';
import request from 'supertest';
import { createApp } from '../src/app.factory';
import { ensureAdmin } from '../src/admin/ensure-admin';
import { resetDb } from './helpers/db';
import { customerA, signedIn } from './helpers/auth';

type Agent = ReturnType<typeof request.agent>;

const admin = { phone: '+998907770000', password: 'admin-parol-1', fullName: 'Admin' };
const PRICE_INVALID = { code: 'PRICE_INVALID', message: "Narx noto'g'ri" };

describe('admin services', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let original: Service[];
  const prisma = new PrismaClient();

  async function adminAgent(): Promise<Agent> {
    await ensureAdmin(prisma, admin);
    const agent = request.agent(server);
    const res = await agent.post('/api/auth/login').send({ phone: admin.phone, password: admin.password });
    if (res.status !== 200) throw new Error(`admin login failed: ${res.status}`);
    return agent;
  }

  async function restore(): Promise<void> {
    for (const service of original) {
      await prisma.service.update({
        where: { id: service.id },
        data: { priceKind: service.priceKind, amount: service.amount, active: service.active },
      });
    }
  }

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    server = app.getHttpServer();
    original = await prisma.service.findMany({ orderBy: { id: 'asc' } });
  });

  beforeEach(async () => {
    await resetDb(prisma);
  });

  afterEach(async () => {
    await restore();
  });

  afterAll(async () => {
    await restore();
    await app.close();
    await prisma.$disconnect();
  });

  it('lists every service, inactive ones too, in catalog order', async () => {
    await prisma.service.update({ where: { key: 'elektrLamp' }, data: { active: false } });
    const agent = await adminAgent();
    const res = await agent.get('/api/admin/services');
    expect(res.status).toBe(200);
    expect(res.body.services).toHaveLength(18);
    expect(res.body.services.slice(0, 2)).toEqual([
      {
        key: 'elektrSocket',
        category: 'elektr',
        priceKind: 'FIXED',
        amount: 60000,
        active: true,
        sortOrder: 1,
      },
      {
        key: 'elektrLamp',
        category: 'elektr',
        priceKind: 'FIXED',
        amount: 100000,
        active: false,
        sortOrder: 2,
      },
    ]);
    expect(res.body.services.find((s: { key: string }) => s.key === 'elektrOther')).toMatchObject({
      priceKind: 'ON_SITE',
      amount: null,
    });
    const catalog = await request(server).get('/api/catalog');
    expect(catalog.body.services.map((s: { key: string }) => s.key)).not.toContain('elektrLamp');
  });

  it('changes a price, shows it in the catalog and keeps the price of earlier orders', async () => {
    const customer = await signedIn(server, customerA);
    const chilonzor = (await prisma.district.findUniqueOrThrow({ where: { slug: 'chilonzor' } })).id;
    const placed = await customer.agent.post('/api/orders').send({
      serviceKey: 'elektrSocket',
      description: 'Rozetka',
      urgent: false,
      timeSlot: 'TODAY',
      clientKey: 'services-key-1',
      address: { districtId: chilonzor, street: 'Bunyodkor', house: '12' },
    });
    expect(placed.status).toBe(201);
    const agent = await adminAgent();
    const res = await agent
      .patch('/api/admin/services/elektrSocket')
      .send({ priceKind: 'FROM', amount: 75000, active: true });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      service: {
        key: 'elektrSocket',
        category: 'elektr',
        priceKind: 'FROM',
        amount: 75000,
        active: true,
        sortOrder: 1,
      },
    });
    const catalog = await request(server).get('/api/catalog');
    expect(catalog.body.services[0]).toEqual({
      key: 'elektrSocket',
      category: 'elektr',
      priceKind: 'FROM',
      amount: 75000,
    });
    const order = await customer.agent.get(`/api/orders/${placed.body.order.id}`);
    expect(order.body.order).toMatchObject({ priceKind: 'FIXED', baseAmount: 60000, total: 60000 });
    const onSite = await agent
      .patch('/api/admin/services/elektrSocket')
      .send({ priceKind: 'ON_SITE', amount: null, active: false });
    expect(onSite.status).toBe(200);
    expect(onSite.body.service).toMatchObject({ priceKind: 'ON_SITE', amount: null, active: false });
    const hidden = await request(server).get('/api/catalog');
    expect(hidden.body.services.map((s: { key: string }) => s.key)).not.toContain('elektrSocket');
    const listed = await agent.get('/api/admin/services');
    expect(listed.body.services[0]).toMatchObject({ key: 'elektrSocket', active: false });
  });

  it('rejects a wrong price and an unknown service', async () => {
    const agent = await adminAgent();
    const bodies: unknown[] = [
      {},
      { priceKind: 'FIXED', amount: 60000 },
      { priceKind: 'FIXED', active: true },
      { priceKind: 'FIXED', amount: null, active: true },
      { priceKind: 'FIXED', amount: 999, active: true },
      { priceKind: 'FIXED', amount: 60500, active: true },
      { priceKind: 'FROM', amount: 50_001_000, active: true },
      { priceKind: 'FROM', amount: '60000', active: true },
      { priceKind: 'FROM', amount: 60000.5, active: true },
      { priceKind: 'FROM', amount: -1000, active: true },
      { priceKind: 'ON_SITE', amount: 60000, active: true },
      { priceKind: 'fixed', amount: 60000, active: true },
      { priceKind: 'FIXED', amount: 60000, active: 'true' },
      [],
    ];
    for (const body of bodies) {
      const res = await agent.patch('/api/admin/services/elektrSocket').send(body as object);
      expect(res.status).toBe(400);
      expect(res.body).toEqual(PRICE_INVALID);
    }
    for (const amount of [1000, 50_000_000]) {
      const ok = await agent
        .patch('/api/admin/services/elektrSocket')
        .send({ priceKind: 'FIXED', amount, active: true });
      expect(ok.status).toBe(200);
    }
    const unknown = await agent
      .patch('/api/admin/services/yoqXizmat')
      .send({ priceKind: 'FIXED', amount: 60000, active: true });
    expect(unknown.status).toBe(400);
    expect(unknown.body).toMatchObject({ code: 'SERVICE_INVALID' });
  });
});
