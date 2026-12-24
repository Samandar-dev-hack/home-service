import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app.factory';
import { resetDb } from './helpers/db';
import { customerA, customerB, masterA, signedIn } from './helpers/auth';
import { DAY, adminAgent, approvedMaster, chilonzorId, confirmedOrder, placeOrder } from './helpers/flow';

const COMPLAINT_INVALID = { code: 'COMPLAINT_INVALID', message: 'Shikoyatni 5–500 belgida yozing' };
const COMPLAINT_NOT_ALLOWED = {
  code: 'COMPLAINT_NOT_ALLOWED',
  message: "Bu buyurtma bo'yicha shikoyat qilib bo'lmaydi",
};
const COMPLAINT_EXISTS = {
  code: 'COMPLAINT_EXISTS',
  message: "Bu buyurtma bo'yicha shikoyatingiz ko'rib chiqilmoqda",
};

describe('complaints', () => {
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

  async function accepted(customer: Awaited<ReturnType<typeof signedIn>>, master: typeof customer) {
    const orderId = await placeOrder(customer.agent, chilonzor);
    const res = await master.agent.post(`/api/master/orders/${orderId}/take`);
    if (res.status !== 200) throw new Error(`take failed: ${res.status}`);
    return orderId;
  }

  it('lets the customer complain once about an order with a master', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await accepted(customer, master);
    expect((await customer.agent.get(`/api/orders/${orderId}`)).body.order).toMatchObject({
      canComplain: true,
      complaintOpen: false,
    });
    const res = await customer.agent
      .post(`/api/orders/${orderId}/complaint`)
      .send({ text: '  Usta qo‘pol gapirdi  ' });
    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({ canComplain: false, complaintOpen: true });
    const stored = await prisma.complaint.findFirstOrThrow();
    expect(stored).toMatchObject({ orderId, kind: 'TEXT', text: 'Usta qo‘pol gapirdi', resolvedAt: null });
    const again = await customer.agent
      .post(`/api/orders/${orderId}/complaint`)
      .send({ text: 'Yana bir gap' });
    expect(again.status).toBe(409);
    expect(again.body).toEqual(COMPLAINT_EXISTS);
  });

  it('allows a new complaint after the admin resolved the first', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await accepted(customer, master);
    await customer.agent.post(`/api/orders/${orderId}/complaint`).send({ text: 'Birinchi shikoyat' });
    const complaint = await prisma.complaint.findFirstOrThrow();
    const admin = await adminAgent(server, prisma);
    expect((await admin.post(`/api/admin/complaints/${complaint.id}/resolve`)).status).toBe(200);
    expect((await customer.agent.get(`/api/orders/${orderId}`)).body.order.canComplain).toBe(true);
    const res = await customer.agent
      .post(`/api/orders/${orderId}/complaint`)
      .send({ text: 'Ikkinchi shikoyat' });
    expect(res.status).toBe(201);
  });

  it('allows a complaint on confirmed and cancelled orders with a master', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const confirmed = await confirmedOrder(master, customer, chilonzor);
    const cancelled = await accepted(customer, master);
    await customer.agent.post(`/api/orders/${cancelled}/cancel`).send({ reason: 'Kerak emas' });
    for (const orderId of [confirmed, cancelled]) {
      const res = await customer.agent.post(`/api/orders/${orderId}/complaint`).send({ text: 'Ish yomon' });
      expect(res.status).toBe(201);
    }
  });

  it('refuses a complaint without a master or after 30 days, and takes one on an assigned order', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const fresh = await placeOrder(customer.agent, chilonzor);
    const assigned = await placeOrder(customer.agent, chilonzor);
    const admin = await adminAgent(server, prisma);
    await admin.post(`/api/admin/orders/${assigned}/assign`).send({ masterId: master.id });
    const old = await accepted(customer, master);
    await prisma.order.update({ where: { id: old }, data: { createdAt: new Date(Date.now() - 31 * DAY) } });
    for (const orderId of [fresh, old]) {
      expect((await customer.agent.get(`/api/orders/${orderId}`)).body.order.canComplain).toBe(false);
      const res = await customer.agent.post(`/api/orders/${orderId}/complaint`).send({ text: 'Ish yomon' });
      expect(res.status).toBe(409);
      expect(res.body).toEqual(COMPLAINT_NOT_ALLOWED);
    }
    expect((await customer.agent.get(`/api/orders/${assigned}`)).body.order.canComplain).toBe(true);
    const res = await customer.agent.post(`/api/orders/${assigned}/complaint`).send({ text: 'Usta kelmadi' });
    expect(res.status).toBe(201);
  });

  it('answers a short, long or wrong text with COMPLAINT_INVALID', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await accepted(customer, master);
    for (const body of [
      {},
      { text: 'abcd' },
      { text: '   abcd   ' },
      { text: 'x'.repeat(501) },
      { text: 5 },
    ]) {
      const res = await customer.agent.post(`/api/orders/${orderId}/complaint`).send(body);
      expect(res.status).toBe(400);
      expect(res.body).toEqual(COMPLAINT_INVALID);
    }
    const edge = await customer.agent
      .post(`/api/orders/${orderId}/complaint`)
      .send({ text: 'x'.repeat(500) });
    expect(edge.status).toBe(201);
  });

  it("hides another customer's order", async () => {
    const customer = await signedIn(server, customerA);
    const other = await signedIn(server, customerB);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await accepted(customer, master);
    const res = await other.agent.post(`/api/orders/${orderId}/complaint`).send({ text: 'Ish yomon' });
    expect(res.status).toBe(404);
  });

  it('lists open complaints and low reviews for the admin, newest first, and resolves them', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const rated = await confirmedOrder(master, customer, chilonzor);
    await customer.agent.post(`/api/orders/${rated}/review`).send({ stars: 2, comment: 'Kech keldi' });
    const complained = await accepted(customer, master);
    await customer.agent.post(`/api/orders/${complained}/complaint`).send({ text: 'Usta kelmadi' });
    const admin = await adminAgent(server, prisma);
    const open = await admin.get('/api/admin/complaints?status=open');
    expect(open.status).toBe(200);
    const person = (fullName: string) => ({ id: expect.any(Number), fullName, phone: expect.any(String) });
    expect(open.body.complaints).toEqual([
      {
        id: expect.any(Number),
        kind: 'TEXT',
        orderId: complained,
        serviceKey: 'elektrSocket',
        customer: person('Ali Valiyev'),
        master: person('Jasur Karimov'),
        text: 'Usta kelmadi',
        stars: null,
        createdAt: expect.any(String),
        resolvedAt: null,
      },
      {
        id: expect.any(Number),
        kind: 'LOW_RATING',
        orderId: rated,
        serviceKey: 'elektrSocket',
        customer: person('Ali Valiyev'),
        master: person('Jasur Karimov'),
        text: 'Kech keldi',
        stars: 2,
        createdAt: expect.any(String),
        resolvedAt: null,
      },
    ]);
    expect((await admin.get('/api/admin/complaints')).body).toEqual(open.body);
    expect((await admin.get('/api/admin/overview')).body.openComplaints).toBe(2);
    const lowId = open.body.complaints[1].id;
    const resolved = await admin.post(`/api/admin/complaints/${lowId}/resolve`);
    expect(resolved.status).toBe(200);
    expect(resolved.body.complaint).toMatchObject({ id: lowId, resolvedAt: expect.any(String) });
    const twice = await admin.post(`/api/admin/complaints/${lowId}/resolve`);
    expect(twice.status).toBe(200);
    expect(twice.body.complaint.resolvedAt).toBe(resolved.body.complaint.resolvedAt);
    const stillOpen = await admin.get('/api/admin/complaints?status=open');
    expect(stillOpen.body.complaints.map((c: { id: number }) => c.id)).toEqual([open.body.complaints[0].id]);
    const done = await admin.get('/api/admin/complaints?status=resolved');
    expect(done.body.complaints.map((c: { id: number }) => c.id)).toEqual([lowId]);
    expect((await admin.get('/api/admin/overview')).body.openComplaints).toBe(1);
  });

  it('answers a wrong filter with BAD_REQUEST and an unknown complaint with NOT_FOUND', async () => {
    const admin = await adminAgent(server, prisma);
    for (const query of ['status=OPEN', 'status=', 'status=all']) {
      const res = await admin.get(`/api/admin/complaints?${query}`);
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ code: 'BAD_REQUEST' });
    }
    const missing = await admin.post('/api/admin/complaints/999/resolve');
    expect(missing.status).toBe(404);
  });

  it('keeps complaints for admins only', async () => {
    const customer = await signedIn(server, customerA);
    expect((await customer.agent.get('/api/admin/complaints')).status).toBe(403);
    expect((await customer.agent.post('/api/admin/complaints/1/resolve')).status).toBe(403);
  });
});
