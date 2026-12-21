import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { createApp } from '../src/app.factory';
import { resetDb } from './helpers/db';
import { customerA, masterA, signedIn } from './helpers/auth';

type Agent = ReturnType<typeof request.agent>;

describe('order contact phone', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let chilonzor: number;
  let keySeq = 0;
  const prisma = new PrismaClient();

  function order(agent: Agent, extra: Record<string, unknown> = {}) {
    keySeq += 1;
    return agent.post('/api/orders').send({
      serviceKey: 'elektrSocket',
      urgent: false,
      timeSlot: 'TODAY',
      clientKey: `phone-key-${keySeq}`,
      address: { districtId: chilonzor, street: 'Bunyodkor', house: '12' },
      ...extra,
    });
  }

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    server = app.getHttpServer();
    chilonzor = (await prisma.district.findUniqueOrThrow({ where: { slug: 'chilonzor' } })).id;
  });

  beforeEach(async () => {
    await resetDb(prisma);
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it("uses the customer's own phone when the order names none", async () => {
    const { agent } = await signedIn(server, customerA);
    const res = await order(agent);
    expect(res.status).toBe(201);
    expect(res.body.order.contactPhone).toBe(customerA.phone);
  });

  it('keeps another number the customer typed, in international form', async () => {
    const { agent } = await signedIn(server, customerA);
    const res = await order(agent, { phone: '90 222 33 44' });
    expect(res.status).toBe(201);
    expect(res.body.order.contactPhone).toBe('+998902223344');
    const list = await agent.get('/api/orders');
    expect(list.body.orders[0]).not.toHaveProperty('contactPhone');
  });

  it('refuses a number that is not an Uzbek phone', async () => {
    const { agent } = await signedIn(server, customerA);
    for (const phone of ['12345', 12, '+7 900 123 45 67', '90 222 33 44\u0000']) {
      const res = await order(agent, { phone });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('PHONE_INVALID');
    }
    expect(await prisma.order.count()).toBe(0);
  });

  it('gives the master who took the order the contact phone, not the account phone', async () => {
    const customer = await signedIn(server, customerA);
    const master = await signedIn(server, masterA);
    await master.agent.put('/api/master/profile').send({ districtIds: [chilonzor], about: '' });
    await prisma.masterProfile.update({ where: { userId: master.id }, data: { status: 'APPROVED' } });
    const placed = await order(customer.agent, { phone: '+998 93 111 22 33' });
    const taken = await master.agent.post(`/api/master/orders/${placed.body.order.id}/take`);
    expect(taken.status).toBe(200);
    expect(taken.body.order.customer.phone).toBe('+998931112233');
  });
});
