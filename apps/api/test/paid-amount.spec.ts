import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app.factory';
import { resetDb } from './helpers/db';
import { customerA, masterA, signedIn } from './helpers/auth';
import { adminAgent, approvedMaster, chilonzorId, doneOrder, placeOrder } from './helpers/flow';

const PAID_AMOUNT_INVALID = { code: 'PAID_AMOUNT_INVALID', message: "To'lagan summani to'g'ri kiriting" };

describe('paid amount', () => {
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

  async function finished(agent: Awaited<ReturnType<typeof signedIn>>['agent']): Promise<number> {
    const orderId = await placeOrder(agent, chilonzor);
    await prisma.order.update({ where: { id: orderId }, data: { status: 'DONE_BY_MASTER' } });
    return orderId;
  }

  async function stored(orderId: number) {
    return prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      select: { status: true, paidAmount: true },
    });
  }

  it('stores what the customer paid on confirmation and shows it to the customer and the admin', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await doneOrder(master, customer, chilonzor, { materials: 40_000 });
    expect((await customer.agent.get(`/api/orders/${orderId}`)).body.order.paidAmount).toBeNull();
    const res = await customer.agent.post(`/api/orders/${orderId}/confirm`).send({ paidAmount: 150_000 });
    expect(res.status).toBe(200);
    expect(res.body.order).toMatchObject({ status: 'CONFIRMED', paidAmount: 150_000 });
    expect(await stored(orderId)).toEqual({ status: 'CONFIRMED', paidAmount: 150_000 });
    expect((await customer.agent.get(`/api/orders/${orderId}`)).body.order.paidAmount).toBe(150_000);
    const admin = await adminAgent(server, prisma);
    const seen = await admin.get(`/api/admin/orders/${orderId}`);
    expect(seen.body.order).toMatchObject({ paidAmount: 150_000, total: 60_000, materialsAmount: 40_000 });
    const own = await master.agent.get(`/api/master/orders/${orderId}`);
    expect(own.status).toBe(200);
    expect(own.body.order).not.toHaveProperty('paidAmount');
  });

  it('confirms without an amount when it is left out or null, and keeps a zero', async () => {
    const customer = await signedIn(server, customerA);
    const admin = await adminAgent(server, prisma);
    const bare = await finished(customer.agent);
    const res = await customer.agent.post(`/api/orders/${bare}/confirm`);
    expect(res.status).toBe(200);
    expect(res.body.order).toMatchObject({ status: 'CONFIRMED', paidAmount: null });
    expect((await admin.get(`/api/admin/orders/${bare}`)).body.order.paidAmount).toBeNull();
    for (const body of [{}, { paidAmount: null }, { other: 5 }]) {
      const orderId = await finished(customer.agent);
      const sent = await customer.agent.post(`/api/orders/${orderId}/confirm`).send(body);
      expect(sent.status).toBe(200);
      expect(await stored(orderId)).toEqual({ status: 'CONFIRMED', paidAmount: null });
    }
    for (const paidAmount of [0, 100_000_000]) {
      const orderId = await finished(customer.agent);
      const sent = await customer.agent.post(`/api/orders/${orderId}/confirm`).send({ paidAmount });
      expect(sent.status).toBe(200);
      expect(sent.body.order.paidAmount).toBe(paidAmount);
      expect(await stored(orderId)).toEqual({ status: 'CONFIRMED', paidAmount });
    }
  });

  it('refuses a wrong amount and leaves the order waiting for confirmation', async () => {
    const customer = await signedIn(server, customerA);
    const orderId = await finished(customer.agent);
    for (const paidAmount of ['150000', -1, 1.5, 100_000_001, 1e21, true, [150_000], { sum: 1 }, '']) {
      const res = await customer.agent.post(`/api/orders/${orderId}/confirm`).send({ paidAmount });
      expect(res.status).toBe(400);
      expect(res.body).toEqual(PAID_AMOUNT_INVALID);
      expect(await stored(orderId)).toEqual({ status: 'DONE_BY_MASTER', paidAmount: null });
    }
    expect(await prisma.orderEvent.count({ where: { orderId, status: 'CONFIRMED' } })).toBe(0);
    const res = await customer.agent.post(`/api/orders/${orderId}/confirm`).send({ paidAmount: 60_000 });
    expect(res.status).toBe(200);
  });

  it('takes no amount for an order that is not waiting for confirmation', async () => {
    const customer = await signedIn(server, customerA);
    const orderId = await placeOrder(customer.agent, chilonzor);
    for (const status of ['NEW', 'IN_PROGRESS', 'CANCELLED'] as const) {
      await prisma.order.update({ where: { id: orderId }, data: { status } });
      const res = await customer.agent.post(`/api/orders/${orderId}/confirm`).send({ paidAmount: 70_000 });
      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({ code: 'ORDER_WRONG_STATUS' });
      expect(await stored(orderId)).toEqual({ status, paidAmount: null });
    }
    await prisma.order.update({ where: { id: orderId }, data: { status: 'DONE_BY_MASTER' } });
    await customer.agent.post(`/api/orders/${orderId}/confirm`).send({ paidAmount: 70_000 });
    const again = await customer.agent.post(`/api/orders/${orderId}/confirm`).send({ paidAmount: 90_000 });
    expect(again.status).toBe(409);
    expect(await stored(orderId)).toEqual({ status: 'CONFIRMED', paidAmount: 70_000 });
  });
});
