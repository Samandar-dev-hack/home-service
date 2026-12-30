import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { createApp } from '../src/app.factory';
import { resetDb } from './helpers/db';
import { adminAgent } from './helpers/flow';

const master = { phone: '+998901112233', password: 'parol12345', fullName: 'Jasur Karimov', role: 'MASTER' };
const CHECKS = { passport: true, skill: true, contract: true };

describe('master signs up on their own', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  const prisma = new PrismaClient();
  let districts: number[];

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    server = app.getHttpServer();
  });

  beforeEach(async () => {
    await resetDb(prisma);
    districts = (await prisma.district.findMany({ orderBy: { sortOrder: 'asc' }, select: { id: true } })).map(
      (district) => district.id,
    );
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  async function signUp() {
    const agent = request.agent(server);
    const res = await agent.post('/api/auth/register').send(master);
    expect(res.status).toBe(201);
    return { agent, id: res.body.user.id as number, user: res.body.user };
  }

  function application(patch: Record<string, unknown> = {}) {
    return {
      categories: ['eshik', 'elektr'],
      homeRegion: 'toshkent-viloyati',
      homeDistrict: 'chirchiq-shahri',
      homeAddress: "  Qatortol ko'chasi, 12-uy ",
      districtIds: [districts[1], districts[0]],
      about: '8 yil tajriba',
      ...patch,
    };
  }

  it('creates a pending master without an application', async () => {
    const { agent, user } = await signUp();
    expect(user).toMatchObject({ role: 'MASTER', masterStatus: 'PENDING', mustChangePassword: false });
    const profile = await agent.get('/api/master/profile');
    expect(profile.status).toBe(200);
    expect(profile.body.profile).toMatchObject({
      status: 'PENDING',
      categories: [],
      districtIds: [],
      homeRegion: null,
      homeDistrict: null,
      homeAddress: null,
      appliedAt: null,
    });
  });

  it('sends the application with categories, home and work districts', async () => {
    const { agent } = await signUp();
    const res = await agent.put('/api/master/application').send(application());
    expect(res.status).toBe(200);
    expect(res.body.profile).toMatchObject({
      status: 'PENDING',
      categories: ['elektr', 'eshik'],
      homeRegion: 'toshkent-viloyati',
      homeDistrict: 'chirchiq-shahri',
      homeAddress: "Qatortol ko'chasi, 12-uy",
      districtIds: [districts[0], districts[1]].sort((a, b) => a - b),
      about: '8 yil tajriba',
    });
    expect(res.body.profile.appliedAt).toEqual(expect.any(String));
    const orders = await agent.get('/api/master/orders/available');
    expect(orders.status).toBe(403);
    expect(orders.body).toMatchObject({ code: 'MASTER_NOT_APPROVED' });
  });

  it.each([
    [{ categories: [] }, 'CATEGORY_INVALID'],
    [{ categories: ['bog'] }, 'CATEGORY_INVALID'],
    [{ homeRegion: undefined }, 'HOME_INVALID'],
    [{ homeRegion: 'mars' }, 'HOME_INVALID'],
    [{ homeDistrict: 'chilonzor-tumani' }, 'HOME_INVALID'],
    [{ homeDistrict: 12 }, 'HOME_INVALID'],
    [{ homeAddress: 'ab' }, 'HOME_INVALID'],
    [{ homeAddress: 'a'.repeat(201) }, 'HOME_INVALID'],
    [{ districtIds: [] }, 'DISTRICTS_INVALID'],
  ])('refuses %j', async (patch, code) => {
    const { agent } = await signUp();
    const res = await agent.put('/api/master/application').send(application(patch));
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ code });
  });

  it('lets the admin approve only a sent application', async () => {
    const { agent, id } = await signUp();
    const admin = await adminAgent(server, prisma);
    const early = await admin.post(`/api/admin/masters/${id}/approve`).send({ checks: CHECKS });
    expect(early.status).toBe(409);
    expect(early.body).toMatchObject({ code: 'APPLICATION_INCOMPLETE' });

    await agent.put('/api/master/application').send(application());
    const detail = await admin.get(`/api/admin/masters/${id}`);
    expect(detail.body.master).toMatchObject({
      homeRegion: 'toshkent-viloyati',
      homeDistrict: 'chirchiq-shahri',
      homeAddress: "Qatortol ko'chasi, 12-uy",
    });
    const approved = await admin.post(`/api/admin/masters/${id}/approve`).send({ checks: CHECKS });
    expect(approved.status).toBe(200);
    expect(approved.body.master).toMatchObject({ status: 'APPROVED', categories: ['elektr', 'eshik'] });

    const again = await agent.put('/api/master/application').send(application({ categories: ['kafel'] }));
    expect(again.status).toBe(409);
    expect(again.body).toMatchObject({ code: 'APPLICATION_CLOSED' });
  });

  it('lets a rejected master send the application again', async () => {
    const { agent, id } = await signUp();
    await agent.put('/api/master/application').send(application());
    const admin = await adminAgent(server, prisma);
    expect((await admin.post(`/api/admin/masters/${id}/reject`).send({})).status).toBe(200);
    const res = await agent.put('/api/master/application').send(application({ categories: ['santexnika'] }));
    expect(res.status).toBe(200);
    expect(res.body.profile).toMatchObject({ status: 'PENDING', categories: ['santexnika'] });
  });

  it('lists every region of Uzbekistan with its districts and cities', async () => {
    const res = await request(server).get('/api/regions');
    expect(res.status).toBe(200);
    expect(res.body.regions).toHaveLength(14);
    const tashkent = res.body.regions.find((region: { slug: string }) => region.slug === 'toshkent-shahri');
    expect(tashkent.districts).toHaveLength(12);
    const andijon = res.body.regions.find((region: { slug: string }) => region.slug === 'andijon');
    expect(andijon).toMatchObject({ name: 'Andijon viloyati' });
    expect(andijon.districts).toContainEqual({ slug: 'andijon-shahri', name: 'Andijon shahri' });
  });

  it('lists the door services in the catalog', async () => {
    const res = await request(server).get('/api/catalog');
    const door = res.body.services.filter((service: { category: string }) => service.category === 'eshik');
    expect(door.map((service: { key: string }) => service.key)).toEqual([
      'eshikLock',
      'eshikAdjust',
      'eshikCloser',
      'eshikInterior',
      'eshikEntrance',
      'eshikOther',
    ]);
  });
});
