import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app.factory';
import { resetDb } from './helpers/db';
import { customerA, customerB, masterA, signedIn } from './helpers/auth';
import {
  adminAgent,
  ageConfirmation,
  approvedMaster,
  chilonzorId,
  confirmedOrder,
  doneOrder,
  masterB,
} from './helpers/flow';

const REVIEW_INVALID = {
  code: 'REVIEW_INVALID',
  message: "Bahoni 1 dan 5 gacha yulduz bilan qo'ying, izoh 300 belgigacha",
};
const REVIEW_NOT_ALLOWED = {
  code: 'REVIEW_NOT_ALLOWED',
  message: "Baho faqat tasdiqlangan ishga 14 kun ichida qo'yiladi",
};
const REVIEW_EXISTS = { code: 'REVIEW_EXISTS', message: "Bu buyurtmaga baho qo'yilgan" };

describe('review', () => {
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

  it('has no review and allows one on a fresh confirmed order', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await confirmedOrder(master, customer, chilonzor);
    const res = await customer.agent.get(`/api/orders/${orderId}`);
    expect(res.body.order).toMatchObject({ review: null, canReview: true });
  });

  it('saves stars and a trimmed comment once and shows them to the customer, master and admin', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await confirmedOrder(master, customer, chilonzor);
    const res = await customer.agent
      .post(`/api/orders/${orderId}/review`)
      .send({ stars: 5, comment: '  Tez va toza ishladi  ' });
    expect(res.status).toBe(201);
    const review = { stars: 5, comment: 'Tez va toza ishladi', createdAt: expect.any(String) };
    expect(res.body.order).toMatchObject({ review, canReview: false });
    expect((await master.agent.get(`/api/master/orders/${orderId}`)).body.order.review).toEqual(review);
    const adminView = await (await adminAgent(server, prisma)).get(`/api/admin/orders/${orderId}`);
    expect(adminView.body.order.review).toEqual(review);
    const again = await customer.agent.post(`/api/orders/${orderId}/review`).send({ stars: 4 });
    expect(again.status).toBe(409);
    expect(again.body).toEqual(REVIEW_EXISTS);
    expect(await prisma.review.count()).toBe(1);
  });

  it('stores an empty or missing comment as null', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const first = await confirmedOrder(master, customer, chilonzor);
    const second = await confirmedOrder(master, customer, chilonzor);
    const a = await customer.agent.post(`/api/orders/${first}/review`).send({ stars: 4, comment: '   ' });
    expect(a.body.order.review).toMatchObject({ stars: 4, comment: null });
    const b = await customer.agent.post(`/api/orders/${second}/review`).send({ stars: 4 });
    expect(b.body.order.review).toMatchObject({ stars: 4, comment: null });
  });

  it('answers wrong stars or a long comment with REVIEW_INVALID', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await confirmedOrder(master, customer, chilonzor);
    const bodies: unknown[] = [
      {},
      { stars: 0 },
      { stars: 6 },
      { stars: 4.5 },
      { stars: '5' },
      { stars: null },
      { stars: 5, comment: 'x'.repeat(301) },
      { stars: 5, comment: 7 },
      { stars: 5, comment: 'Yaxshi\u0000' },
    ];
    for (const body of bodies) {
      const res = await customer.agent.post(`/api/orders/${orderId}/review`).send(body as object);
      expect(res.status).toBe(400);
      expect(res.body).toEqual(REVIEW_INVALID);
    }
    const edge = await customer.agent
      .post(`/api/orders/${orderId}/review`)
      .send({ stars: 1, comment: 'x'.repeat(300) });
    expect(edge.status).toBe(201);
  });

  it('refuses a review before confirmation or after 14 days', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const done = await doneOrder(master, customer, chilonzor);
    const early = await customer.agent.post(`/api/orders/${done}/review`).send({ stars: 5 });
    expect(early.status).toBe(409);
    expect(early.body).toEqual(REVIEW_NOT_ALLOWED);
    expect((await customer.agent.get(`/api/orders/${done}`)).body.order.canReview).toBe(false);
    const late = await confirmedOrder(master, customer, chilonzor);
    await ageConfirmation(prisma, late, 15);
    expect((await customer.agent.get(`/api/orders/${late}`)).body.order.canReview).toBe(false);
    const res = await customer.agent.post(`/api/orders/${late}/review`).send({ stars: 5 });
    expect(res.status).toBe(409);
    expect(res.body).toEqual(REVIEW_NOT_ALLOWED);
    const inTime = await confirmedOrder(master, customer, chilonzor);
    await ageConfirmation(prisma, inTime, 13);
    expect((await customer.agent.post(`/api/orders/${inTime}/review`).send({ stars: 5 })).status).toBe(201);
  });

  it("hides another customer's order and refuses masters", async () => {
    const customer = await signedIn(server, customerA);
    const other = await signedIn(server, customerB);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await confirmedOrder(master, customer, chilonzor);
    const res = await other.agent.post(`/api/orders/${orderId}/review`).send({ stars: 5 });
    expect(res.status).toBe(404);
    expect((await master.agent.post(`/api/orders/${orderId}/review`).send({ stars: 5 })).status).toBe(403);
    expect(await prisma.review.count()).toBe(0);
  });

  it('turns a review of 3 stars or less into an open complaint', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const low = await confirmedOrder(master, customer, chilonzor);
    const high = await confirmedOrder(master, customer, chilonzor);
    await customer.agent.post(`/api/orders/${low}/review`).send({ stars: 3, comment: 'Kech keldi' });
    await customer.agent.post(`/api/orders/${high}/review`).send({ stars: 4 });
    const complaints = await prisma.complaint.findMany();
    expect(complaints).toHaveLength(1);
    expect(complaints[0]).toMatchObject({ orderId: low, kind: 'LOW_RATING', text: null, resolvedAt: null });
  });

  it("shows the master's average and count on the profile and to the admin", async () => {
    const customer = await signedIn(server, customerA);
    const a = await approvedMaster(server, prisma, masterA, chilonzor);
    const b = await approvedMaster(server, prisma, masterB, chilonzor);
    expect((await a.agent.get('/api/master/profile')).body.profile.rating).toEqual({
      average: null,
      count: 0,
    });
    for (const stars of [5, 4, 4]) {
      const orderId = await confirmedOrder(a, customer, chilonzor);
      await customer.agent.post(`/api/orders/${orderId}/review`).send({ stars });
    }
    const forB = await confirmedOrder(b, customer, chilonzor);
    await customer.agent.post(`/api/orders/${forB}/review`).send({ stars: 1 });
    expect((await a.agent.get('/api/master/profile')).body.profile.rating).toEqual({
      average: 4.3,
      count: 3,
    });
    const list = await (await adminAgent(server, prisma)).get('/api/admin/masters?status=APPROVED');
    const ratings = Object.fromEntries(
      list.body.masters.map((m: { userId: number; rating: unknown }) => [m.userId, m.rating]),
    );
    expect(ratings).toEqual({ [a.id]: { average: 4.3, count: 3 }, [b.id]: { average: 1, count: 1 } });
  });
});
