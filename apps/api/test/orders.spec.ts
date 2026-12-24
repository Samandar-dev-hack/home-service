import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { createApp } from '../src/app.factory';
import { priceOrder } from '../src/orders/pricing';
import { resetDb } from './helpers/db';
import { customerA, customerB, masterA, signedIn } from './helpers/auth';

type Agent = ReturnType<typeof request.agent>;

const REAL_TIMERS = [
  'nextTick',
  'setImmediate',
  'clearImmediate',
  'setTimeout',
  'clearTimeout',
  'setInterval',
  'clearInterval',
  'queueMicrotask',
  'hrtime',
  'performance',
] as const;

const SUMMARY_KEYS = [
  'addressText',
  'baseAmount',
  'category',
  'createdAt',
  'districtId',
  'id',
  'paymentMethod',
  'priceKind',
  'quote',
  'serviceKey',
  'status',
  'surcharge',
  'timeSlot',
  'total',
  'urgent',
  'visitStart',
  'warrantyOf',
];
const DETAIL_KEYS = [
  ...SUMMARY_KEYS,
  'canCallWarranty',
  'canCancel',
  'canComplain',
  'canConfirm',
  'canReview',
  'complaintOpen',
  'cancelReason',
  'contactPhone',
  'description',
  'etaMinutes',
  'etaSetAt',
  'events',
  'latitude',
  'longitude',
  'master',
  'masterNote',
  'materialsAmount',
  'paidAmount',
  'photos',
  'review',
  'warrantyOrderId',
  'warrantyUntil',
  'workPhotos',
].sort();

describe('order pricing', () => {
  it('uses the fixed amount without urgency', () => {
    expect(priceOrder('FIXED', 60000, false)).toEqual({ baseAmount: 60000, surcharge: 0, total: 60000 });
  });

  it('adds 30% for an urgent call, rounded to 1 000', () => {
    expect(priceOrder('FIXED', 60000, true)).toEqual({ baseAmount: 60000, surcharge: 18000, total: 78000 });
    expect(priceOrder('FROM', 125000, true)).toEqual({ baseAmount: 125000, surcharge: 38000, total: 163000 });
    expect(priceOrder('FROM', 121000, true)).toEqual({ baseAmount: 121000, surcharge: 36000, total: 157000 });
  });

  it('charges the 50 000 inspection fee when the price is set on site', () => {
    expect(priceOrder('ON_SITE', null, false)).toEqual({ baseAmount: 50000, surcharge: 0, total: 50000 });
    expect(priceOrder('ON_SITE', null, true)).toEqual({ baseAmount: 50000, surcharge: 15000, total: 65000 });
  });
});

describe('orders', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let districtId: number;
  let otherDistrictId: number;
  let keySeq = 0;
  const prisma = new PrismaClient();

  function newKey(): string {
    keySeq += 1;
    return `client-key-${keySeq}`;
  }

  function orderBody(extra: Record<string, unknown> = {}) {
    return {
      serviceKey: 'elektrSocket',
      description: '  Rozetka ishlamayapti  ',
      urgent: false,
      timeSlot: 'TODAY',
      clientKey: newKey(),
      address: { districtId, street: 'Bunyodkor', house: '12', apartment: '45', landmark: 'Korzinka yonida' },
      ...extra,
    };
  }

  async function place(agent: Agent, extra: Record<string, unknown> = {}) {
    const res = await agent.post('/api/orders').send(orderBody(extra));
    if (res.status !== 201) throw new Error(`order failed: ${res.status} ${JSON.stringify(res.body)}`);
    return res.body.order as { id: number } & Record<string, unknown>;
  }

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    server = app.getHttpServer();
    districtId = (await prisma.district.findUniqueOrThrow({ where: { slug: 'chilonzor' } })).id;
    otherDistrictId = (await prisma.district.findUniqueOrThrow({ where: { slug: 'yunusobod' } })).id;
  });

  beforeEach(async () => {
    await resetDb(prisma);
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('creates an order priced on the server with an address snapshot and a NEW event', async () => {
    const { agent, id } = await signedIn(server, customerA);
    const res = await agent.post('/api/orders').send(orderBody({ baseAmount: 1, total: 1 }));
    expect(res.status).toBe(201);
    const order = res.body.order;
    expect(Object.keys(order).sort()).toEqual(DETAIL_KEYS);
    expect(order).toEqual({
      id: expect.any(Number),
      serviceKey: 'elektrSocket',
      category: 'elektr',
      status: 'NEW',
      urgent: false,
      timeSlot: 'TODAY',
      visitStart: null,
      priceKind: 'FIXED',
      baseAmount: 60000,
      surcharge: 0,
      total: 60000,
      districtId,
      addressText: 'Bunyodkor, 12, 45 (Korzinka yonida)',
      createdAt: expect.any(String),
      description: 'Rozetka ishlamayapti',
      latitude: null,
      longitude: null,
      events: [{ status: 'NEW', createdAt: expect.any(String) }],
      photos: [],
      workPhotos: [],
      quote: null,
      paymentMethod: 'CASH',
      warrantyOf: null,
      review: null,
      canReview: false,
      canComplain: false,
      complaintOpen: false,
      warrantyOrderId: null,
      warrantyUntil: null,
      canCallWarranty: false,
      master: null,
      etaMinutes: null,
      etaSetAt: null,
      cancelReason: null,
      contactPhone: customerA.phone,
      canCancel: true,
      materialsAmount: null,
      paidAmount: null,
      masterNote: null,
      canConfirm: false,
    });
    expect(new Date(order.createdAt).toISOString()).toBe(order.createdAt);
    const events = await prisma.orderEvent.findMany({ where: { orderId: order.id } });
    expect(events).toEqual([expect.objectContaining({ status: 'NEW', actorId: id })]);
    expect(await prisma.address.count()).toBe(0);
    expect(await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).toMatchObject({
      paymentMethod: 'CASH',
    });
  });

  it('stores the chosen payment method', async () => {
    const { agent } = await signedIn(server, customerA);
    const card = await place(agent, { paymentMethod: 'CARD' });
    expect(card.paymentMethod).toBe('CARD');
    expect(await prisma.order.findUniqueOrThrow({ where: { id: card.id } })).toMatchObject({
      paymentMethod: 'CARD',
    });
    const cash = await place(agent, { paymentMethod: 'CASH' });
    expect(cash.paymentMethod).toBe('CASH');
    const list = await agent.get('/api/orders');
    expect(list.body.orders.map((o: { paymentMethod: string }) => o.paymentMethod)).toEqual(['CASH', 'CARD']);
  });

  it('prices FROM, ON_SITE and urgent orders and forces ASAP when urgent', async () => {
    const { agent } = await signedIn(server, customerA);
    const from = await place(agent, { serviceKey: 'santexnikaLeak' });
    expect(from).toMatchObject({
      priceKind: 'FROM',
      baseAmount: 120000,
      surcharge: 0,
      total: 120000,
      category: 'santexnika',
    });
    const tiles = await place(agent, { serviceKey: 'kafelLay' });
    expect(tiles).toMatchObject({
      serviceKey: 'kafelLay',
      priceKind: 'FROM',
      baseAmount: 550000,
      surcharge: 0,
      total: 550000,
      category: 'kafel',
    });
    const onSite = await place(agent, {
      serviceKey: 'elektrOther',
      description: 'Uyda chiroq miltillayapti',
    });
    expect(onSite).toMatchObject({ priceKind: 'ON_SITE', baseAmount: 50000, surcharge: 0, total: 50000 });
    const urgent = await place(agent, { urgent: true, timeSlot: 'TOMORROW' });
    expect(urgent).toMatchObject({
      urgent: true,
      timeSlot: 'ASAP',
      baseAmount: 60000,
      surcharge: 18000,
      total: 78000,
    });
    const urgentOnSite = await place(agent, {
      serviceKey: 'santexnikaOther',
      urgent: true,
      timeSlot: undefined,
      description: 'Quvurdan suv sizyapti',
    });
    expect(urgentOnSite).toMatchObject({
      timeSlot: 'ASAP',
      baseAmount: 50000,
      surcharge: 15000,
      total: 65000,
    });
  });

  it('stores a scheduled visit as a UTC instant and shows it in the list and the detail', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-17T10:30:00+05:00'), doNotFake: [...REAL_TIMERS] });
    try {
      const { agent } = await signedIn(server, customerA);
      const order = await place(agent, {
        timeSlot: 'SCHEDULED',
        visit: { date: '2026-12-17', startHour: 10 },
      });
      expect(order).toMatchObject({
        timeSlot: 'SCHEDULED',
        visitStart: '2026-12-17T05:00:00.000Z',
        urgent: false,
        surcharge: 0,
      });
      const row = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
      expect(row).toMatchObject({ timeSlot: 'SCHEDULED', visitStart: new Date('2026-12-17T05:00:00.000Z') });
      const later = await place(agent, {
        timeSlot: 'SCHEDULED',
        visit: { date: '2026-12-19', startHour: 22 },
      });
      expect(later.visitStart).toBe('2026-12-19T17:00:00.000Z');
      for (const visit of [
        { date: '2026-12-17', startHour: 8 },
        { date: '2026-12-24', startHour: 10 },
        { date: '2026-12-16', startHour: 22 },
      ]) {
        const res = await agent.post('/api/orders').send(orderBody({ timeSlot: 'SCHEDULED', visit }));
        expect({ visit, status: res.status, code: res.body.code }).toEqual({
          visit,
          status: 400,
          code: 'TIME_INVALID',
        });
      }
      const list = await agent.get('/api/orders');
      expect(list.body.orders.map((o: { visitStart: string | null }) => o.visitStart)).toEqual([
        '2026-12-19T17:00:00.000Z',
        '2026-12-17T05:00:00.000Z',
      ]);
      const detail = await agent.get(`/api/orders/${order.id}`);
      expect(detail.body.order.visitStart).toBe('2026-12-17T05:00:00.000Z');
      const urgent = await place(agent, {
        urgent: true,
        timeSlot: 'SCHEDULED',
        visit: { date: '2026-12-18', startHour: 14 },
      });
      expect(urgent).toMatchObject({ timeSlot: 'ASAP', visitStart: null, surcharge: 18000 });
    } finally {
      jest.useRealTimers();
    }
  });

  it('builds the address text without empty parts', async () => {
    const { agent } = await signedIn(server, customerA);
    const order = await place(agent, {
      address: { districtId, street: 'Navoiy', house: '5', apartment: '', landmark: null },
    });
    expect(order.addressText).toBe('Navoiy, 5');
    const withLandmark = await place(agent, {
      address: { districtId, street: 'Navoiy', house: '5', landmark: 'Bozor' },
    });
    expect(withLandmark.addressText).toBe('Navoiy, 5 (Bozor)');
    const withApartment = await place(agent, {
      address: { districtId, street: 'Chilonzor 9 kvartal', house: '3', apartment: '14' },
    });
    expect(withApartment.addressText).toBe('Chilonzor 9 kvartal, 3, 14');
  });

  it('leaves the house out of the text for an old saved address without one', async () => {
    const { agent, id } = await signedIn(server, customerA);
    const old = await prisma.address.create({
      data: { userId: id, districtId, street: 'Eski 7', apartment: '2' },
    });
    expect(old.house).toBe('');
    const order = await place(agent, { address: undefined, addressId: old.id });
    expect(order).toMatchObject({ addressText: 'Eski 7, 2', latitude: null, longitude: null });
  });

  it('copies the coordinates of a new or saved address into the order', async () => {
    const { agent } = await signedIn(server, customerA);
    const fresh = await place(agent, {
      address: {
        districtId,
        street: 'Navoiy',
        house: '5',
        latitude: 41.3111,
        longitude: 69.2797,
        save: true,
      },
    });
    expect(fresh).toMatchObject({ latitude: 41.3111, longitude: 69.2797, addressText: 'Navoiy, 5' });
    const saved = (await agent.get('/api/addresses')).body.addresses[0];
    expect(saved).toMatchObject({ house: '5', latitude: 41.3111, longitude: 69.2797 });
    const second = await agent.post('/api/addresses').send({
      districtId: otherDistrictId,
      street: "Amir Temur shoh ko'chasi",
      house: '1',
      latitude: 41.3656,
      longitude: 69.2875,
    });
    const fromSaved = await place(agent, { address: undefined, addressId: second.body.address.id });
    expect(fromSaved).toMatchObject({ districtId: otherDistrictId, latitude: 41.3656, longitude: 69.2875 });
    const listed = (await agent.get('/api/orders')).body.orders[0];
    expect(listed).not.toHaveProperty('latitude');
    const rows = await prisma.order.findMany({
      orderBy: { id: 'asc' },
      select: { latitude: true, longitude: true },
    });
    expect(rows).toEqual([
      { latitude: 41.3111, longitude: 69.2797 },
      { latitude: 41.3656, longitude: 69.2875 },
    ]);
  });

  it('saves the new address when asked and uses a saved address by id', async () => {
    const { agent } = await signedIn(server, customerA);
    await place(agent, { address: { districtId, street: 'Navoiy', house: '5', apartment: '3', save: true } });
    const saved = await agent.get('/api/addresses');
    expect(saved.body.addresses).toEqual([
      {
        id: expect.any(Number),
        districtId,
        street: 'Navoiy',
        house: '5',
        apartment: '3',
        landmark: null,
        latitude: null,
        longitude: null,
      },
    ]);
    const second = await agent
      .post('/api/addresses')
      .send({ districtId: otherDistrictId, street: 'Amir Temur', house: '1', landmark: 'Metro' });
    const order = await place(agent, { address: undefined, addressId: second.body.address.id });
    expect(order).toMatchObject({ districtId: otherDistrictId, addressText: 'Amir Temur, 1 (Metro)' });
    expect(await prisma.address.count()).toBe(2);
  });

  it('places the order but skips saving an 11th address', async () => {
    const { agent } = await signedIn(server, customerA);
    for (let i = 0; i < 10; i += 1)
      await agent.post('/api/addresses').send({ districtId, street: `Ko'cha ${i}`, house: '1' });
    const res = await agent
      .post('/api/orders')
      .send(orderBody({ address: { districtId, street: 'Yangi', house: '1', save: true } }));
    expect(res.status).toBe(201);
    expect(Object.keys(res.body.order).sort()).toEqual(DETAIL_KEYS);
    expect(res.body.order.addressText).toBe('Yangi, 1');
    expect(await prisma.order.count()).toBe(1);
    expect(await prisma.address.count()).toBe(10);
    expect(await prisma.address.count({ where: { street: 'Yangi' } })).toBe(0);
  });

  it('returns the same order with 200 for a repeated client key', async () => {
    const { agent } = await signedIn(server, customerA);
    const body = orderBody({ address: { districtId, street: 'Navoiy', house: '5', save: true } });
    const first = await agent.post('/api/orders').send(body);
    expect(first.status).toBe(201);
    const again = await agent.post('/api/orders').send(body);
    expect(again.status).toBe(200);
    expect(again.body).toEqual(first.body);
    const parallel = await Promise.all(
      [1, 2, 3].map(() => agent.post('/api/orders').send({ ...body, clientKey: 'parallel-key' })),
    );
    expect(parallel.map((r) => r.status).sort()).toEqual([200, 200, 201]);
    expect(new Set(parallel.map((r) => r.body.order.id)).size).toBe(1);
    expect(await prisma.order.count()).toBe(2);
    expect(await prisma.orderEvent.count()).toBe(2);
    expect(await prisma.address.count()).toBe(2);
    const b = await signedIn(server, customerB);
    const other = await b.agent.post('/api/orders').send(body);
    expect(other.status).toBe(201);
    expect(other.body.order.id).not.toBe(first.body.order.id);
  });

  it('takes an order without any description, even for an on-site inspection', async () => {
    const { agent } = await signedIn(server, customerA);
    for (const [serviceKey, key] of [
      ['elektrOther', 'no-description-1'],
      ['elektrSocket', 'no-description-2'],
    ] as const) {
      const res = await agent.post('/api/orders').send({
        serviceKey,
        urgent: false,
        timeSlot: 'TODAY',
        clientKey: key,
        address: { districtId, street: 'Navoiy', house: '5' },
      });
      expect(res.status).toBe(201);
      expect(res.body.order.description).toBe('');
    }
  });

  it('answers each invalid field with its own code', async () => {
    const { agent } = await signedIn(server, customerA);
    const cases: Array<[Record<string, unknown>, number, string]> = [
      [{ serviceKey: 'nope' }, 400, 'SERVICE_INVALID'],
      [{ serviceKey: 5 }, 400, 'SERVICE_INVALID'],
      [{ serviceKey: undefined }, 400, 'SERVICE_INVALID'],
      [{ description: 12 }, 400, 'BAD_REQUEST'],
      [{ description: 'x'.repeat(1001) }, 400, 'DESCRIPTION_LONG'],
      [{ timeSlot: 'LATER' }, 400, 'TIME_INVALID'],
      [{ timeSlot: undefined }, 400, 'TIME_INVALID'],
      [{ timeSlot: 'SCHEDULED' }, 400, 'TIME_INVALID'],
      [{ timeSlot: 'SCHEDULED', visit: 'tomorrow' }, 400, 'TIME_INVALID'],
      [{ timeSlot: 'SCHEDULED', visit: [] }, 400, 'TIME_INVALID'],
      [{ timeSlot: 'SCHEDULED', visit: { date: '2026-02-30', startHour: 10 } }, 400, 'TIME_INVALID'],
      [{ timeSlot: 'SCHEDULED', visit: { date: '2020-01-01', startHour: 10 } }, 400, 'TIME_INVALID'],
      [{ timeSlot: 'SCHEDULED', visit: { date: 20261218, startHour: '10' } }, 400, 'TIME_INVALID'],
      [{ timeSlot: 'SCHEDULED', visit: { date: { y: 2026 }, startHour: [10] } }, 400, 'TIME_INVALID'],
      [{ urgent: 'yes' }, 400, 'BAD_REQUEST'],
      [{ paymentMethod: 'BITCOIN' }, 400, 'BAD_REQUEST'],
      [{ paymentMethod: 'card' }, 400, 'BAD_REQUEST'],
      [{ paymentMethod: 1 }, 400, 'BAD_REQUEST'],
      [{ clientKey: 'short' }, 400, 'BAD_REQUEST'],
      [{ clientKey: 'x'.repeat(65) }, 400, 'BAD_REQUEST'],
      [{ clientKey: 12345678 }, 400, 'BAD_REQUEST'],
      [{ address: undefined }, 400, 'ADDRESS_INVALID'],
      [{ addressId: 1 }, 400, 'ADDRESS_INVALID'],
      [{ address: 'Navoiy 5' }, 400, 'ADDRESS_INVALID'],
      [{ address: { districtId, street: 'x', house: '5' } }, 400, 'ADDRESS_INVALID'],
      [{ address: { districtId, street: 'Navoiy', house: '5', save: 'yes' } }, 400, 'ADDRESS_INVALID'],
      [{ address: { districtId: 999999, street: 'Navoiy', house: '5' } }, 400, 'DISTRICT_INVALID'],
      [{ address: { districtId: 'x', street: 'Navoiy', house: '5' } }, 400, 'DISTRICT_INVALID'],
      [{ address: { districtId, street: 'Navoiy' } }, 400, 'HOUSE_REQUIRED'],
      [{ address: { districtId, street: 'Navoiy', house: '  ' } }, 400, 'HOUSE_REQUIRED'],
      [{ address: { districtId, street: 'Navoiy', house: '5', latitude: 41.3 } }, 400, 'BAD_REQUEST'],
      [
        { address: { districtId, street: 'Navoiy', house: '5', latitude: 41.3, longitude: 200 } },
        400,
        'BAD_REQUEST',
      ],
      [{ address: undefined, addressId: 999999 }, 400, 'ADDRESS_INVALID'],
      [{ address: undefined, addressId: 'abc' }, 400, 'ADDRESS_INVALID'],
      [{ serviceKey: 'elektrSocket\u0000' }, 400, 'SERVICE_INVALID'],
      [{ description: 'Rozetka\u0000 kuydi' }, 400, 'BAD_REQUEST'],
      [{ clientKey: 'abcdefgh\u0000' }, 400, 'BAD_REQUEST'],
      [{ address: { districtId, street: 'Navoiy\u0000 5', house: '5' } }, 400, 'ADDRESS_INVALID'],
      [
        { address: { districtId, street: 'Navoiy', house: '5', apartment: '4\u0000' } },
        400,
        'ADDRESS_INVALID',
      ],
      [
        { address: { districtId, street: 'Navoiy', house: '5', landmark: 'Bozor\u0000' } },
        400,
        'ADDRESS_INVALID',
      ],
      [{ address: { districtId, street: 'Navoiy', house: '5\u0000' } }, 400, 'HOUSE_REQUIRED'],
    ];
    for (const [extra, status, code] of cases) {
      const res = await agent.post('/api/orders').send(orderBody(extra));
      expect({ extra, status: res.status, code: res.body.code }).toEqual({ extra, status, code });
      expect(typeof res.body.message).toBe('string');
    }
    for (const raw of ['[]', '"text"', 'null']) {
      const res = await agent.post('/api/orders').set('Content-Type', 'application/json').send(raw);
      expect(res.status).toBe(400);
      expect(typeof res.body.code).toBe('string');
    }
    expect(await prisma.order.count()).toBe(0);
  });

  it("does not let a customer order to someone else's saved address", async () => {
    const a = await signedIn(server, customerA);
    const b = await signedIn(server, customerB);
    const foreign = await b.agent.post('/api/addresses').send({ districtId, street: 'Begona', house: '3' });
    const res = await a.agent
      .post('/api/orders')
      .send(orderBody({ address: undefined, addressId: foreign.body.address.id }));
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ code: 'ADDRESS_INVALID' });
  });

  it('rejects a service that is switched off', async () => {
    const { agent } = await signedIn(server, customerA);
    await prisma.service.update({ where: { key: 'elektrLamp' }, data: { active: false } });
    try {
      const res = await agent.post('/api/orders').send(orderBody({ serviceKey: 'elektrLamp' }));
      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        code: 'SERVICE_INVALID',
        message: "Xizmat topilmadi. Ro'yxatdan qayta tanlang",
      });
    } finally {
      await prisma.service.update({ where: { key: 'elektrLamp' }, data: { active: true } });
    }
  });

  it("lists only the caller's orders, newest first, as summaries", async () => {
    const a = await signedIn(server, customerA);
    const b = await signedIn(server, customerB);
    const first = await place(a.agent);
    const second = await place(a.agent, { serviceKey: 'santexnikaTap' });
    await place(b.agent);
    const res = await a.agent.get('/api/orders');
    expect(res.status).toBe(200);
    expect(res.body.orders.map((o: { id: number }) => o.id)).toEqual([second.id, first.id]);
    expect(Object.keys(res.body.orders[0]).sort()).toEqual(SUMMARY_KEYS);
  });

  it('shows one order to its owner only', async () => {
    const a = await signedIn(server, customerA);
    const b = await signedIn(server, customerB);
    const order = await place(a.agent);
    const own = await a.agent.get(`/api/orders/${order.id}`);
    expect(own.status).toBe(200);
    expect(own.body).toEqual({ order });
    const foreign = await b.agent.get(`/api/orders/${order.id}`);
    expect(foreign.status).toBe(404);
    expect(foreign.body).toEqual({ code: 'NOT_FOUND', message: 'Topilmadi' });
    for (const bad of ['abc', '0', '99999999999', '999999']) {
      const res = await a.agent.get(`/api/orders/${bad}`);
      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({ code: 'NOT_FOUND' });
    }
  });

  it("shows the master's phone only once the master has accepted", async () => {
    const a = await signedIn(server, customerA);
    const master = await signedIn(server, masterA);
    const order = await place(a.agent);
    for (const status of ['ACCEPTED', 'DONE_BY_MASTER', 'CONFIRMED'] as const) {
      await prisma.order.update({ where: { id: order.id }, data: { masterId: master.id, status } });
      const res = await a.agent.get(`/api/orders/${order.id}`);
      expect(res.body.order.master).toEqual({
        fullName: 'Jasur Karimov',
        phone: '+998901112233',
        verified: false,
        payoutCard: null,
      });
      expect(res.body.order).toMatchObject({ etaMinutes: null, etaSetAt: null });
    }
    await prisma.order.update({ where: { id: order.id }, data: { status: 'CANCELLED' } });
    const cancelled = await a.agent.get(`/api/orders/${order.id}`);
    expect(cancelled.body.order.master).toEqual({
      fullName: 'Jasur Karimov',
      phone: null,
      verified: false,
      payoutCard: null,
    });
  });

  it("shows the master's payout card only for a card order once the master has accepted", async () => {
    const a = await signedIn(server, customerA);
    const master = await signedIn(server, masterA);
    await prisma.masterProfile.update({
      where: { userId: master.id },
      data: { payoutCard: '8600123412341234' },
    });
    const card = await place(a.agent, { paymentMethod: 'CARD' });
    const cash = await place(a.agent);
    await prisma.order.updateMany({ data: { masterId: master.id, status: 'ACCEPTED' } });
    expect((await a.agent.get(`/api/orders/${card.id}`)).body.order.master).toMatchObject({
      phone: '+998901112233',
      payoutCard: '8600123412341234',
    });
    expect((await a.agent.get(`/api/orders/${cash.id}`)).body.order.master).toMatchObject({
      phone: '+998901112233',
      payoutCard: null,
    });
    await prisma.order.update({ where: { id: card.id }, data: { status: 'CANCELLED' } });
    expect((await a.agent.get(`/api/orders/${card.id}`)).body.order.master).toMatchObject({
      phone: null,
      payoutCard: null,
    });
    await prisma.masterProfile.update({ where: { userId: master.id }, data: { payoutCard: null } });
    await prisma.order.update({ where: { id: card.id }, data: { status: 'DONE_BY_MASTER' } });
    expect((await a.agent.get(`/api/orders/${card.id}`)).body.order.master).toMatchObject({
      payoutCard: null,
    });
  });

  it('tells the customer whether the master was verified in person', async () => {
    const a = await signedIn(server, customerA);
    const master = await signedIn(server, masterA);
    const order = await place(a.agent);
    expect(order.master).toBeNull();
    await prisma.order.update({ where: { id: order.id }, data: { masterId: master.id, status: 'ACCEPTED' } });
    const unverified = await a.agent.get(`/api/orders/${order.id}`);
    expect(unverified.body.order.master).toEqual({
      fullName: 'Jasur Karimov',
      phone: '+998901112233',
      verified: false,
      payoutCard: null,
    });
    await prisma.masterProfile.update({ where: { userId: master.id }, data: { verifiedAt: new Date() } });
    const verified = await a.agent.get(`/api/orders/${order.id}`);
    expect(verified.body.order.master).toEqual({
      fullName: 'Jasur Karimov',
      phone: '+998901112233',
      verified: true,
      payoutCard: null,
    });
    expect(JSON.stringify(verified.body)).not.toContain('verifiedAt');
    await prisma.masterProfile.delete({ where: { userId: master.id } });
    const gone = await a.agent.get(`/api/orders/${order.id}`);
    expect(gone.body.order.master).toMatchObject({ verified: false });
    await prisma.order.update({ where: { id: order.id }, data: { masterId: null, status: 'NEW' } });
    expect((await a.agent.get(`/api/orders/${order.id}`)).body.order.master).toBeNull();
  });

  it('cancels with a reason in NEW and ACCEPTED and writes the history', async () => {
    const { agent, id } = await signedIn(server, customerA);
    for (const status of ['NEW', 'ACCEPTED'] as const) {
      const order = await place(agent);
      await prisma.order.update({ where: { id: order.id }, data: { status } });
      const res = await agent
        .post(`/api/orders/${order.id}/cancel`)
        .send({ reason: '  Fikrimdan qaytdim  ' });
      expect(res.status).toBe(200);
      expect(res.body.order).toMatchObject({
        status: 'CANCELLED',
        cancelReason: 'Fikrimdan qaytdim',
        canCancel: false,
      });
      expect(res.body.order.events.map((e: { status: string }) => e.status)).toEqual(['NEW', 'CANCELLED']);
      const events = await prisma.orderEvent.findMany({
        where: { orderId: order.id },
        orderBy: { id: 'asc' },
      });
      expect(events[1]).toMatchObject({ status: 'CANCELLED', actorId: id, note: 'Fikrimdan qaytdim' });
    }
  });

  it('refuses to cancel once the master has finished, or twice', async () => {
    const { agent } = await signedIn(server, customerA);
    for (const status of ['DONE_BY_MASTER', 'CONFIRMED', 'CANCELLED'] as const) {
      const order = await place(agent);
      await prisma.order.update({ where: { id: order.id }, data: { status } });
      const res = await agent.post(`/api/orders/${order.id}/cancel`).send({ reason: 'Fikrimdan qaytdim' });
      expect(res.status).toBe(409);
      expect(res.body).toEqual({
        code: 'ORDER_CANNOT_CANCEL',
        message: "Bu buyurtmani endi bekor qilib bo'lmaydi. Admin bilan bog'laning",
      });
      expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe(status);
    }
  });

  it('lets the customer confirm the work once the master has finished', async () => {
    const { agent, id } = await signedIn(server, customerA);
    const master = await signedIn(server, masterA);
    const order = await place(agent);
    await prisma.order.update({
      where: { id: order.id },
      data: {
        masterId: master.id,
        status: 'DONE_BY_MASTER',
        materialsAmount: 45000,
        masterNote: 'Rozetka almashtirildi',
      },
    });
    const done = await agent.get(`/api/orders/${order.id}`);
    expect(done.body.order).toMatchObject({
      status: 'DONE_BY_MASTER',
      materialsAmount: 45000,
      masterNote: 'Rozetka almashtirildi',
      canConfirm: true,
      canCancel: false,
    });
    const res = await agent.post(`/api/orders/${order.id}/confirm`);
    expect(res.status).toBe(200);
    expect(Object.keys(res.body.order).sort()).toEqual(DETAIL_KEYS);
    expect(res.body.order).toMatchObject({ status: 'CONFIRMED', canConfirm: false, materialsAmount: 45000 });
    expect(res.body.order.events.map((e: { status: string }) => e.status)).toEqual(['NEW', 'CONFIRMED']);
    const row = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(row.confirmedAt).toBeInstanceOf(Date);
    const events = await prisma.orderEvent.findMany({ where: { orderId: order.id }, orderBy: { id: 'asc' } });
    expect(events[1]).toMatchObject({ status: 'CONFIRMED', actorId: id });
    const again = await agent.post(`/api/orders/${order.id}/confirm`);
    expect(again.status).toBe(409);
    expect(again.body).toEqual({
      code: 'ORDER_WRONG_STATUS',
      message: "Buyurtma holati o'zgargan. Sahifani yangilang",
    });
  });

  it('confirms only a finished order of the caller', async () => {
    const a = await signedIn(server, customerA);
    const b = await signedIn(server, customerB);
    const order = await place(a.agent);
    for (const status of ['NEW', 'ACCEPTED', 'CANCELLED'] as const) {
      await prisma.order.update({ where: { id: order.id }, data: { status } });
      const res = await a.agent.post(`/api/orders/${order.id}/confirm`);
      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({ code: 'ORDER_WRONG_STATUS' });
      expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe(status);
    }
    await prisma.order.update({ where: { id: order.id }, data: { status: 'DONE_BY_MASTER' } });
    const foreign = await b.agent.post(`/api/orders/${order.id}/confirm`);
    expect(foreign.status).toBe(404);
    expect((await a.agent.post('/api/orders/abc/confirm')).status).toBe(404);
    const master = await signedIn(server, masterA);
    expect((await master.agent.post(`/api/orders/${order.id}/confirm`)).status).toBe(403);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe('DONE_BY_MASTER');
    expect(await prisma.orderEvent.count({ where: { status: 'CONFIRMED' } })).toBe(0);
  });

  it('requires a 3 to 300 character reason to cancel', async () => {
    const { agent } = await signedIn(server, customerA);
    const order = await place(agent);
    for (const reason of [' ab ', 'x'.repeat(301), 12, undefined, 'Fikrimdan\u0000 qaytdim']) {
      const res = await agent.post(`/api/orders/${order.id}/cancel`).send({ reason });
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ code: 'CANCEL_REASON_REQUIRED', message: 'Bekor qilish sababini yozing' });
    }
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe('NEW');
  });

  it('does not let anyone else cancel an order', async () => {
    const a = await signedIn(server, customerA);
    const b = await signedIn(server, customerB);
    const order = await place(a.agent);
    const res = await b.agent.post(`/api/orders/${order.id}/cancel`).send({ reason: 'Begona bekor' });
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ code: 'NOT_FOUND' });
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe('NEW');
  });

  it('refuses anonymous callers and non-customers', async () => {
    const anonymous = await request(server).get('/api/orders');
    expect(anonymous.status).toBe(401);
    const { agent } = await signedIn(server, masterA);
    for (const res of [
      await agent.get('/api/orders'),
      await agent.post('/api/orders').send(orderBody()),
      await agent.get('/api/orders/1'),
      await agent.post('/api/orders/1/cancel').send({ reason: 'Sabab bor' }),
    ]) {
      expect(res.status).toBe(403);
      expect(res.body).toMatchObject({ code: 'FORBIDDEN' });
    }
  });
});
