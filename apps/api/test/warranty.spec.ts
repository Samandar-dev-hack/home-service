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
  finishOrder,
  placeOrder,
} from './helpers/flow';

const WARRANTY_INVALID = { code: 'WARRANTY_INVALID', message: 'Muammoni 5–300 belgida yozing' };
const WARRANTY_NOT_ALLOWED = {
  code: 'WARRANTY_NOT_ALLOWED',
  message: 'Kafolat faqat tasdiqlangan ishga 30 kun ichida beriladi',
};
const WARRANTY_EXISTS = {
  code: 'WARRANTY_EXISTS',
  message: "Bu buyurtma bo'yicha kafolat chaqiruvi ochiq",
};

describe('warranty', () => {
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

  function callWarranty(
    agent: Awaited<ReturnType<typeof signedIn>>['agent'],
    orderId: number,
    text: unknown,
  ) {
    return agent.post(`/api/orders/${orderId}/warranty`).send({ text });
  }

  it('shows the warranty window on a confirmed order', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await confirmedOrder(master, customer, chilonzor);
    const res = await customer.agent.get(`/api/orders/${orderId}`);
    const stored = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(res.body.order).toMatchObject({
      canCallWarranty: true,
      warrantyOf: null,
      warrantyOrderId: null,
      warrantyUntil: new Date(stored.confirmedAt!.getTime() + 30 * 24 * 3_600_000).toISOString(),
    });
    const fresh = await placeOrder(customer.agent, chilonzor);
    expect((await customer.agent.get(`/api/orders/${fresh}`)).body.order).toMatchObject({
      canCallWarranty: false,
      warrantyUntil: null,
    });
  });

  it('creates a free order assigned to the same master with the same place', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const originalId = await confirmedOrder(master, customer, chilonzor, { urgent: true });
    const res = await callWarranty(customer.agent, originalId, '  Rozetka yana qizib ketdi  ');
    expect(res.status).toBe(201);
    const original = await prisma.order.findUniqueOrThrow({ where: { id: originalId } });
    expect(res.body.order).toMatchObject({
      serviceKey: original.serviceKey,
      category: original.category,
      status: 'ACCEPTED',
      urgent: false,
      timeSlot: 'ASAP',
      finalPrice: null,
      districtId: original.districtId,
      addressText: original.addressText,
      contactPhone: original.contactPhone,
      latitude: original.latitude,
      longitude: original.longitude,
      description: 'Rozetka yana qizib ketdi',
      warrantyOf: originalId,
      master: { fullName: 'Jasur Karimov' },
      canCallWarranty: false,
    });
    const warrantyId = res.body.order.id;
    expect(await prisma.order.findUniqueOrThrow({ where: { id: warrantyId } })).toMatchObject({
      priceKind: 'FIXED',
      baseAmount: 0,
      surcharge: 0,
      total: 0,
    });
    const events = await prisma.orderEvent.findMany({
      where: { orderId: warrantyId },
      orderBy: { id: 'asc' },
    });
    expect(events.map((event) => [event.status, event.actorId, event.note])).toEqual([
      ['NEW', customer.id, null],
      ['ACCEPTED', null, 'warranty'],
    ]);
    const originalView = await customer.agent.get(`/api/orders/${originalId}`);
    expect(originalView.body.order).toMatchObject({ warrantyOrderId: warrantyId, canCallWarranty: false });
    const masterView = await master.agent.get(`/api/master/orders/${warrantyId}`);
    expect(masterView.body.order).toMatchObject({
      status: 'ACCEPTED',
      finalPrice: null,
      warrantyOf: originalId,
    });
    const masterList = await master.agent.get('/api/master/orders');
    expect(masterList.body.orders.find((o: { id: number }) => o.id === warrantyId).warrantyOf).toBe(
      originalId,
    );
    const admin = await adminAgent(server, prisma);
    const adminList = await admin.get('/api/admin/orders');
    expect(adminList.body.orders.find((o: { id: number }) => o.id === warrantyId).warrantyOf).toBe(
      originalId,
    );
    const adminOriginal = await admin.get(`/api/admin/orders/${originalId}`);
    expect(adminOriginal.body.order).toMatchObject({ warrantyOf: null, warrantyOrderId: warrantyId });
    const customerList = await customer.agent.get('/api/orders');
    expect(customerList.body.orders.find((o: { id: number }) => o.id === warrantyId).warrantyOf).toBe(
      originalId,
    );
  });

  it('leaves the order new for the admin when the master is busy or no longer approved', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const busyOriginal = await confirmedOrder(master, customer, chilonzor);
    const goneOriginal = await confirmedOrder(master, customer, chilonzor);
    for (let i = 0; i < 3; i += 1) {
      const orderId = await placeOrder(customer.agent, chilonzor);
      await master.agent.post(`/api/master/orders/${orderId}/take`);
    }
    const busy = await callWarranty(customer.agent, busyOriginal, 'Yana buzildi');
    expect(busy.status).toBe(201);
    expect(busy.body.order).toMatchObject({ status: 'NEW', master: null, warrantyOf: busyOriginal });
    await prisma.order.updateMany({ where: { status: 'ACCEPTED' }, data: { status: 'CANCELLED' } });
    await prisma.masterProfile.update({ where: { userId: master.id }, data: { status: 'REJECTED' } });
    const gone = await callWarranty(customer.agent, goneOriginal, 'Yana buzildi');
    expect(gone.body.order).toMatchObject({ status: 'NEW', master: null });
    const events = await prisma.orderEvent.findMany({ where: { orderId: gone.body.order.id } });
    expect(events.map((event) => event.status)).toEqual(['NEW']);
  });

  it('leaves the order new for the admin when the master no longer serves the category or district', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const categoryOriginal = await confirmedOrder(master, customer, chilonzor);
    const districtOriginal = await confirmedOrder(master, customer, chilonzor);
    await prisma.masterProfile.update({ where: { userId: master.id }, data: { categories: ['santexnika'] } });
    const category = await callWarranty(customer.agent, categoryOriginal, 'Yana buzildi');
    expect(category.status).toBe(201);
    expect(category.body.order).toMatchObject({ status: 'NEW', master: null, warrantyOf: categoryOriginal });

    const profile = await prisma.masterProfile.update({
      where: { userId: master.id },
      data: { categories: ['elektr'] },
    });
    const other = await prisma.district.findFirstOrThrow({ where: { id: { not: chilonzor } } });
    await prisma.masterDistrict.deleteMany({ where: { masterProfileId: profile.id } });
    await prisma.masterDistrict.create({ data: { masterProfileId: profile.id, districtId: other.id } });
    const district = await callWarranty(customer.agent, districtOriginal, 'Yana buzildi');
    expect(district.status).toBe(201);
    expect(district.body.order).toMatchObject({ status: 'NEW', master: null, warrantyOf: districtOriginal });
    const events = await prisma.orderEvent.findMany({ where: { orderId: district.body.order.id } });
    expect(events.map((event) => event.status)).toEqual(['NEW']);
  });

  it('returns the order to new when the master releases it with a reason', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const originalId = await confirmedOrder(master, customer, chilonzor);
    const warrantyId = (await callWarranty(customer.agent, originalId, 'Yana buzildi')).body.order.id;
    const noReason = await master.agent.post(`/api/master/orders/${warrantyId}/release`).send({});
    expect(noReason.status).toBe(400);
    const released = await master.agent
      .post(`/api/master/orders/${warrantyId}/release`)
      .send({ reason: 'Bugun kela olmayman' });
    expect(released.status).toBe(204);
    const order = await prisma.order.findUniqueOrThrow({ where: { id: warrantyId } });
    expect(order).toMatchObject({ status: 'NEW', masterId: null, warrantyOfId: originalId });
  });

  it('allows one open warranty call per order and another after it is finished', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const originalId = await confirmedOrder(master, customer, chilonzor);
    const first = await callWarranty(customer.agent, originalId, 'Yana buzildi');
    const again = await callWarranty(customer.agent, originalId, 'Yana buzildi');
    expect(again.status).toBe(409);
    expect(again.body).toEqual(WARRANTY_EXISTS);
    await finishOrder(master, customer, first.body.order.id);
    const confirmed = await customer.agent.post(`/api/orders/${first.body.order.id}/confirm`);
    expect(confirmed.body.order).toMatchObject({ status: 'CONFIRMED', canCallWarranty: false });
    const second = await callWarranty(customer.agent, originalId, 'Uchinchi marta buzildi');
    expect(second.status).toBe(201);
    const cancelled = await customer.agent
      .post(`/api/orders/${second.body.order.id}/cancel`)
      .send({ reason: 'O‘zim tuzatdim' });
    expect(cancelled.status).toBe(200);
    expect((await callWarranty(customer.agent, originalId, 'Yana buzildi')).status).toBe(201);
  });

  it('refuses a warranty before confirmation, after 30 days or on a warranty order', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const done = await doneOrder(master, customer, chilonzor);
    const old = await confirmedOrder(master, customer, chilonzor);
    await ageConfirmation(prisma, old, 31);
    const recent = await confirmedOrder(master, customer, chilonzor);
    const warrantyId = (await callWarranty(customer.agent, recent, 'Yana buzildi')).body.order.id;
    await finishOrder(master, customer, warrantyId);
    await customer.agent.post(`/api/orders/${warrantyId}/confirm`);
    for (const orderId of [done, old, warrantyId]) {
      const res = await callWarranty(customer.agent, orderId, 'Yana buzildi');
      expect(res.status).toBe(409);
      expect(res.body).toEqual(WARRANTY_NOT_ALLOWED);
    }
    expect((await customer.agent.get(`/api/orders/${old}`)).body.order.canCallWarranty).toBe(false);
    const edge = await confirmedOrder(master, customer, chilonzor);
    await ageConfirmation(prisma, edge, 29);
    expect((await callWarranty(customer.agent, edge, 'Yana buzildi')).status).toBe(201);
  });

  it('answers a short, long or wrong text with WARRANTY_INVALID', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await confirmedOrder(master, customer, chilonzor);
    for (const text of [undefined, 'abcd', '  abcd  ', 'x'.repeat(301), 12, 'Buzildi\u0000']) {
      const res = await callWarranty(customer.agent, orderId, text);
      expect(res.status).toBe(400);
      expect(res.body).toEqual(WARRANTY_INVALID);
    }
    expect(await prisma.order.count()).toBe(1);
  });

  it("hides another customer's order", async () => {
    const customer = await signedIn(server, customerA);
    const other = await signedIn(server, customerB);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await confirmedOrder(master, customer, chilonzor);
    const res = await callWarranty(other.agent, orderId, 'Yana buzildi');
    expect(res.status).toBe(404);
  });
});
