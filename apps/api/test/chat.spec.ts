import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app.factory';
import { resetDb } from './helpers/db';
import { customerA, customerB, masterA, signedIn } from './helpers/auth';
import {
  Account,
  adminAgent,
  approvedMaster,
  chilonzorId,
  confirmedOrder,
  doneOrder,
  masterB,
  placeOrder,
} from './helpers/flow';

const MESSAGE_INVALID = { code: 'MESSAGE_INVALID', message: 'Xabarni yozing: 1000 belgigacha' };
const CHAT_CLOSED = { code: 'CHAT_CLOSED', message: 'Bu buyurtmada chat yopilgan' };
const NOT_FOUND = { code: 'NOT_FOUND', message: 'Topilmadi' };

describe('order chat', () => {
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

  async function takenOrder(customer: Account, master: Account): Promise<number> {
    const orderId = await placeOrder(customer.agent, chilonzor);
    const res = await master.agent.post(`/api/master/orders/${orderId}/take`);
    if (res.status !== 200) throw new Error(`take failed: ${res.status}`);
    return orderId;
  }

  it('lets the customer and the assigned master exchange messages', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await takenOrder(customer, master);

    const empty = await customer.agent.get(`/api/orders/${orderId}/messages`);
    expect(empty.status).toBe(200);
    expect(empty.body).toEqual({ messages: [], open: true });

    const first = await customer.agent
      .post(`/api/orders/${orderId}/messages`)
      .send({ text: '  Uyda bo‘laman, domofon 12  ' });
    expect(first.status).toBe(200);
    expect(first.body).toEqual({
      messages: [
        {
          id: expect.any(Number),
          from: 'customer',
          mine: true,
          text: 'Uyda bo‘laman, domofon 12',
          createdAt: expect.any(String),
        },
      ],
      open: true,
    });
    expect(new Date(first.body.messages[0].createdAt).toISOString()).toBe(first.body.messages[0].createdAt);

    const reply = await master.agent
      .post(`/api/master/orders/${orderId}/messages`)
      .send({ text: 'Yaxshi, 30 daqiqada' });
    expect(reply.status).toBe(200);
    expect(
      reply.body.messages.map((m: { from: string; mine: boolean; text: string }) => [m.from, m.mine, m.text]),
    ).toEqual([
      ['customer', false, 'Uyda bo‘laman, domofon 12'],
      ['master', true, 'Yaxshi, 30 daqiqada'],
    ]);

    const seen = await customer.agent.get(`/api/orders/${orderId}/messages`);
    expect(seen.body.open).toBe(true);
    expect(seen.body.messages.map((m: { from: string; mine: boolean }) => [m.from, m.mine])).toEqual([
      ['customer', true],
      ['master', false],
    ]);
    expect(seen.body.messages[0].id).toBeLessThan(seen.body.messages[1].id);
  });

  it('shows the chat to the admin read-only', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await takenOrder(customer, master);
    await customer.agent.post(`/api/orders/${orderId}/messages`).send({ text: 'Salom' });
    await master.agent.post(`/api/master/orders/${orderId}/messages`).send({ text: 'Assalomu alaykum' });
    const admin = await adminAgent(server, prisma);
    const res = await admin.get(`/api/admin/orders/${orderId}/messages`);
    expect(res.status).toBe(200);
    expect(res.body.open).toBe(true);
    expect(
      res.body.messages.map((m: { from: string; mine: boolean; text: string }) => [m.from, m.mine, m.text]),
    ).toEqual([
      ['customer', false, 'Salom'],
      ['master', false, 'Assalomu alaykum'],
    ]);
    expect((await admin.post(`/api/admin/orders/${orderId}/messages`).send({ text: 'x' })).status).toBe(404);
    expect((await admin.get('/api/admin/orders/999999/messages')).body).toEqual(NOT_FOUND);
  });

  it('answers 404 to a stranger customer and to another master', async () => {
    const customer = await signedIn(server, customerA);
    const stranger = await signedIn(server, customerB);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const other = await approvedMaster(server, prisma, masterB, chilonzor);
    const orderId = await takenOrder(customer, master);
    for (const res of [
      await stranger.agent.get(`/api/orders/${orderId}/messages`),
      await stranger.agent.post(`/api/orders/${orderId}/messages`).send({ text: 'Salom' }),
      await other.agent.get(`/api/master/orders/${orderId}/messages`),
      await other.agent.post(`/api/master/orders/${orderId}/messages`).send({ text: 'Salom' }),
      await customer.agent.get('/api/orders/999999/messages'),
    ]) {
      expect(res.status).toBe(404);
      expect(res.body).toEqual(NOT_FOUND);
    }
    expect((await master.agent.get(`/api/orders/${orderId}/messages`)).status).toBe(403);
    expect((await customer.agent.get(`/api/master/orders/${orderId}/messages`)).status).toBe(403);
    expect(await prisma.orderMessage.count()).toBe(0);
  });

  it('stays open while the work waits for confirmation and closes after it', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const done = await doneOrder(master, customer, chilonzor);
    const late = await customer.agent.post(`/api/orders/${done}/messages`).send({ text: 'Rahmat' });
    expect(late.status).toBe(200);
    expect(late.body.open).toBe(true);

    const orderId = await takenOrder(customer, master);
    await customer.agent.post(`/api/orders/${orderId}/messages`).send({ text: 'Kutaman' });
    await master.agent.post(`/api/master/orders/${orderId}/finish`).send({ amount: 60_000 });
    await customer.agent.post(`/api/orders/${orderId}/confirm`).send({});
    for (const res of [
      await customer.agent.post(`/api/orders/${orderId}/messages`).send({ text: 'Yana savol' }),
      await master.agent.post(`/api/master/orders/${orderId}/messages`).send({ text: 'Javob' }),
    ]) {
      expect(res.status).toBe(409);
      expect(res.body).toEqual(CHAT_CLOSED);
    }
    const read = await customer.agent.get(`/api/orders/${orderId}/messages`);
    expect(read.status).toBe(200);
    expect(read.body).toMatchObject({ open: false, messages: [{ text: 'Kutaman', mine: true }] });
    const masterRead = await master.agent.get(`/api/master/orders/${orderId}/messages`);
    expect(masterRead.body).toMatchObject({ open: false, messages: [{ text: 'Kutaman', mine: false }] });
    const confirmed = await confirmedOrder(master, customer, chilonzor);
    expect((await customer.agent.get(`/api/orders/${confirmed}/messages`)).body).toEqual({
      messages: [],
      open: false,
    });
  });

  it('closes the chat of a cancelled order but keeps it readable', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await takenOrder(customer, master);
    await master.agent.post(`/api/master/orders/${orderId}/messages`).send({ text: 'Yo‘ldaman' });
    const cancel = await customer.agent
      .post(`/api/orders/${orderId}/cancel`)
      .send({ reason: 'Rejam o‘zgardi' });
    expect(cancel.status).toBe(200);
    const write = await master.agent
      .post(`/api/master/orders/${orderId}/messages`)
      .send({ text: 'Tushunarli' });
    expect(write.status).toBe(409);
    expect(write.body).toEqual(CHAT_CLOSED);
    const read = await master.agent.get(`/api/master/orders/${orderId}/messages`);
    expect(read.status).toBe(200);
    expect(read.body).toMatchObject({
      open: false,
      messages: [{ from: 'master', mine: true, text: 'Yo‘ldaman' }],
    });
    const admin = await adminAgent(server, prisma);
    expect((await admin.get(`/api/admin/orders/${orderId}/messages`)).body.messages).toHaveLength(1);
  });

  it('is closed before a master is assigned', async () => {
    const customer = await signedIn(server, customerA);
    const orderId = await placeOrder(customer.agent, chilonzor);
    const read = await customer.agent.get(`/api/orders/${orderId}/messages`);
    expect(read.status).toBe(200);
    expect(read.body).toEqual({ messages: [], open: false });
    const write = await customer.agent.post(`/api/orders/${orderId}/messages`).send({ text: 'Salom' });
    expect(write.status).toBe(409);
    expect(write.body).toEqual(CHAT_CLOSED);
    const admin = await adminAgent(server, prisma);
    expect((await admin.get(`/api/admin/orders/${orderId}/messages`)).body).toEqual({
      messages: [],
      open: false,
    });
  });

  it('refuses an empty, blank, too long or non-text message', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await takenOrder(customer, master);
    for (const body of [
      {},
      { text: '' },
      { text: '   \n ' },
      { text: 'a'.repeat(1001) },
      { text: 42 },
      { text: 'a\u0000b' },
    ]) {
      const res = await customer.agent.post(`/api/orders/${orderId}/messages`).send(body);
      expect(res.status).toBe(400);
      expect(res.body).toEqual(MESSAGE_INVALID);
    }
    const masterRes = await master.agent.post(`/api/master/orders/${orderId}/messages`).send({ text: ' ' });
    expect(masterRes.status).toBe(400);
    expect(masterRes.body).toEqual(MESSAGE_INVALID);
    const longest = await customer.agent
      .post(`/api/orders/${orderId}/messages`)
      .send({ text: 'a'.repeat(1000) });
    expect(longest.status).toBe(200);
    expect(longest.body.messages[0].text).toHaveLength(1000);
    expect(await prisma.orderMessage.count()).toBe(1);
  });

  it('takes the chat away from a master who released the order and gives it to the next one', async () => {
    const customer = await signedIn(server, customerA);
    const first = await approvedMaster(server, prisma, masterA, chilonzor);
    const second = await approvedMaster(server, prisma, masterB, chilonzor);
    const orderId = await takenOrder(customer, first);
    await first.agent.post(`/api/master/orders/${orderId}/messages`).send({ text: 'Birinchi usta' });
    const release = await first.agent
      .post(`/api/master/orders/${orderId}/release`)
      .send({ reason: 'Vaqtim yetmaydi' });
    expect(release.status).toBe(204);

    expect((await first.agent.get(`/api/master/orders/${orderId}/messages`)).status).toBe(404);
    expect(
      (await first.agent.post(`/api/master/orders/${orderId}/messages`).send({ text: 'Salom' })).status,
    ).toBe(404);
    expect((await customer.agent.get(`/api/orders/${orderId}/messages`)).body).toEqual({
      messages: [],
      open: false,
    });

    await second.agent.post(`/api/master/orders/${orderId}/take`);
    const reply = await second.agent
      .post(`/api/master/orders/${orderId}/messages`)
      .send({ text: 'Ikkinchi usta' });
    expect(reply.status).toBe(200);
    expect(
      reply.body.messages.map((m: { from: string; mine: boolean; text: string }) => [m.from, m.mine, m.text]),
    ).toEqual([
      ['master', false, 'Birinchi usta'],
      ['master', true, 'Ikkinchi usta'],
    ]);
    expect((await first.agent.get(`/api/master/orders/${orderId}/messages`)).status).toBe(404);
  });

  it('keeps who wrote a message after the sender account is removed', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    const orderId = await takenOrder(customer, master);
    await master.agent.post(`/api/master/orders/${orderId}/messages`).send({ text: 'Usta yozdi' });
    await prisma.orderMessage.updateMany({ data: { senderId: null } });
    const res = await customer.agent.get(`/api/orders/${orderId}/messages`);
    expect(res.body.messages).toEqual([
      expect.objectContaining({ from: 'master', mine: false, text: 'Usta yozdi' }),
    ]);
  });
});
