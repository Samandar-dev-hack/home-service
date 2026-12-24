import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { createApp } from '../src/app.factory';
import { resetDb } from './helpers/db';
import { customerA, masterA, signedIn } from './helpers/auth';
import { ageConfirmation, approvedMaster, chilonzorId, confirmedOrder, doneOrder } from './helpers/flow';

describe('recent jobs', () => {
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
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('is empty without confirmed jobs and needs no login', async () => {
    const res = await request(server).get('/api/recent-jobs');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ jobs: [], stats: { jobs: 0, masters: 0, rating: null, reviews: 0 } });
  });

  it('lists confirmed jobs newest first with price, district and stars, and nothing personal', async () => {
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const customer = await signedIn(server, customerA);
    const older = await confirmedOrder(master, customer, chilonzor, { quote: 90_000 });
    await ageConfirmation(prisma, older, 2);
    const newer = await confirmedOrder(master, customer, chilonzor, {
      serviceKey: 'elektrLamp',
      quote: 120_000,
    });
    await customer.agent.post(`/api/orders/${newer}/review`).send({ stars: 5, comment: 'Zo‘r' });
    await doneOrder(master, customer, chilonzor);

    const res = await request(server).get('/api/recent-jobs');
    expect(res.status).toBe(200);
    expect(res.body.jobs).toEqual([
      {
        serviceKey: 'elektrLamp',
        category: 'elektr',
        district: 'chilonzor',
        price: 120_000,
        stars: 5,
        confirmedAt: expect.any(String),
      },
      {
        serviceKey: 'elektrSocket',
        category: 'elektr',
        district: 'chilonzor',
        price: 90_000,
        stars: null,
        confirmedAt: expect.any(String),
      },
    ]);
    expect(res.body.stats).toEqual({ jobs: 2, masters: 1, rating: 5, reviews: 1 });
    expect(JSON.stringify(res.body)).not.toMatch(/Bunyodkor|998|Zo‘r|fullName|phone/);
  });

  it('leaves out warranty calls and shows at most 12 jobs', async () => {
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const customer = await signedIn(server, customerA);
    const first = await confirmedOrder(master, customer, chilonzor);
    for (let index = 0; index < 12; index += 1) {
      await confirmedOrder(master, customer, chilonzor);
    }
    const latest = await prisma.order.findFirstOrThrow({ orderBy: { id: 'desc' } });
    await prisma.order.update({ where: { id: latest.id }, data: { warrantyOfId: first } });

    const res = await request(server).get('/api/recent-jobs');
    expect(res.body.jobs).toHaveLength(12);
    expect(res.body.stats.jobs).toBe(12);
  });
});
