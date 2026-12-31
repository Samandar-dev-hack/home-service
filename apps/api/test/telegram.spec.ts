import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { createApp } from '../src/app.factory';
import { TelegramService } from '../src/telegram/telegram.service';
import { customerA, customerB, masterA, signedIn } from './helpers/auth';
import { resetDb } from './helpers/db';
import {
  Account,
  Agent,
  DAY,
  adminAgent,
  approvedMaster,
  chilonzorId,
  masterB,
  placeOrder,
} from './helpers/flow';

const ENV = {
  TELEGRAM_BOT_TOKEN: '123456:test-token',
  TELEGRAM_BOT_USERNAME: 'hs_test_bot',
  TELEGRAM_WEBHOOK_SECRET: 'webhook-secret-123',
  APP_URL: 'https://hs.example/',
  PANEL_URL: 'https://panel.hs.example',
};
const LINKED = 'Telegram ulandi. Buyurtmalar haqida xabarlar shu yerga keladi.';
const STALE = 'Havola eskirgan. Saytdagi profil sahifasidan qaytadan «Telegramni ulash»ni bosing.';
const STOPPED = "Xabarlar o'chirildi.";
const SEND_URL = `https://api.telegram.org/bot${ENV.TELEGRAM_BOT_TOKEN}/sendMessage`;

type Sent = { chatId: string; text: string };

const masterC = { phone: '+998905556677', password: 'parol12345', fullName: 'Sardor Toshev', role: 'MASTER' };
const masterD = { phone: '+998906667788', password: 'parol12345', fullName: 'Olim Nazarov', role: 'MASTER' };
const masterE = {
  phone: '+998907778899',
  password: 'parol12345',
  fullName: 'Rustam Qodirov',
  role: 'MASTER',
};

describe('telegram notifications', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let telegram: TelegramService;
  let chilonzor: number;
  let fetchMock: jest.SpyInstance;
  let status = 200;
  const saved: Record<string, string | undefined> = {};
  const prisma = new PrismaClient();

  beforeAll(async () => {
    for (const [name, value] of Object.entries(ENV)) {
      saved[name] = process.env[name];
      process.env[name] = value;
    }
    fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async () => {
      return new Response(JSON.stringify({ ok: status === 200 }), { status });
    });
    app = await createApp();
    await app.init();
    server = app.getHttpServer();
    telegram = app.get(TelegramService);
    chilonzor = await chilonzorId(prisma);
  });

  beforeEach(async () => {
    await telegram.idle();
    await resetDb(prisma);
    status = 200;
    fetchMock.mockClear();
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    fetchMock.mockRestore();
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  async function clearSent(): Promise<void> {
    await telegram.idle();
    fetchMock.mockClear();
  }

  async function sent(): Promise<Sent[]> {
    await telegram.idle();
    return fetchMock.mock.calls.map(([url, init]: [string, RequestInit]) => {
      expect(url).toBe(SEND_URL);
      const body = JSON.parse(String(init.body)) as { chat_id: string; text: string };
      return { chatId: body.chat_id, text: body.text };
    });
  }

  async function sentTo(chatId: string): Promise<string[]> {
    return (await sent()).filter((message) => message.chatId === chatId).map((message) => message.text);
  }

  function update(chatId: number, text: string, secret: string | null = ENV.TELEGRAM_WEBHOOK_SECRET) {
    const req = request(server).post('/api/telegram/webhook');
    if (secret !== null) req.set('X-Telegram-Bot-Api-Secret-Token', secret);
    return req.send({
      update_id: 1,
      message: { message_id: 1, chat: { id: chatId, type: 'private' }, text },
    });
  }

  async function linkCode(agent: Agent): Promise<string> {
    const res = await agent.post('/api/telegram/link');
    expect(res.status).toBe(200);
    return new URL(res.body.url).searchParams.get('start') ?? '';
  }

  async function linkChat(account: Account, chatId: number): Promise<void> {
    const code = await linkCode(account.agent);
    expect((await update(chatId, `/start ${code}`)).status).toBe(200);
    await clearSent();
  }

  async function chatOf(userId: number): Promise<string | null> {
    return (await prisma.user.findUniqueOrThrow({ where: { id: userId } })).telegramChatId;
  }

  async function takenOrder(customer: Account, master: Account): Promise<number> {
    const orderId = await placeOrder(customer.agent, chilonzor);
    expect((await master.agent.post(`/api/master/orders/${orderId}/take`)).status).toBe(200);
    return orderId;
  }

  describe('linking', () => {
    it('reports the status and makes a fresh 15 minute start link', async () => {
      const customer = await signedIn(server, customerA);
      const before = await customer.agent.get('/api/telegram');
      expect(before.status).toBe(200);
      expect(before.body).toEqual({ enabled: true, botUsername: 'hs_test_bot', linked: false });

      const res = await customer.agent.post('/api/telegram/link');
      expect(res.status).toBe(200);
      expect(res.body.url).toMatch(/^https:\/\/t\.me\/hs_test_bot\?start=[A-Za-z0-9_-]{24}$/);
      const first = await prisma.telegramLink.findFirstOrThrow({ where: { userId: customer.id } });
      const ttl = first.expiresAt.getTime() - Date.now();
      expect(ttl).toBeGreaterThan(14 * 60 * 1000);
      expect(ttl).toBeLessThanOrEqual(15 * 60 * 1000);

      const second = await linkCode(customer.agent);
      expect(second).not.toBe(first.code);
      expect(await prisma.telegramLink.findMany({ where: { userId: customer.id } })).toEqual([
        expect.objectContaining({ code: second }),
      ]);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('requires a session for the status and the link', async () => {
      expect((await request(server).get('/api/telegram')).status).toBe(401);
      expect((await request(server).post('/api/telegram/link')).status).toBe(401);
      expect((await request(server).delete('/api/telegram/link')).status).toBe(401);
    });

    it('rejects webhook calls without the right secret', async () => {
      const customer = await signedIn(server, customerA);
      const code = await linkCode(customer.agent);
      const wrong = await update(5001, `/start ${code}`, 'wrong-secret');
      expect(wrong.status).toBe(403);
      expect(wrong.body).toEqual({ code: 'WEBHOOK_FORBIDDEN', message: "Bu so'rovga ruxsat yo'q" });
      expect((await update(5001, `/start ${code}`, null)).status).toBe(403);
      expect(await chatOf(customer.id)).toBeNull();
      expect(await sent()).toEqual([]);
    });

    it('links the chat with a valid code once and replies', async () => {
      const customer = await signedIn(server, customerA);
      const code = await linkCode(customer.agent);
      const res = await update(5001, `/start ${code}`);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ ok: true });
      expect(await sent()).toEqual([{ chatId: '5001', text: LINKED }]);
      expect(await chatOf(customer.id)).toBe('5001');
      expect(await prisma.telegramLink.count()).toBe(0);
      expect((await customer.agent.get('/api/telegram')).body).toMatchObject({ linked: true });

      await clearSent();
      await update(5002, `/start ${code}`);
      expect(await sent()).toEqual([{ chatId: '5002', text: STALE }]);
      expect(await chatOf(customer.id)).toBe('5001');
    });

    it('answers expired, unknown and missing codes with the stale text', async () => {
      const customer = await signedIn(server, customerA);
      const code = await linkCode(customer.agent);
      await prisma.telegramLink.update({ where: { code }, data: { expiresAt: new Date(Date.now() - 1000) } });
      await update(5001, `/start ${code}`);
      await update(5001, '/start nonexistent-code-1234567');
      await update(5001, '/start');
      expect(await sent()).toEqual([
        { chatId: '5001', text: STALE },
        { chatId: '5001', text: STALE },
        { chatId: '5001', text: STALE },
      ]);
      expect(await chatOf(customer.id)).toBeNull();
      expect(await prisma.telegramLink.count()).toBe(0);
    });

    it('moves a chat to the account that linked it last', async () => {
      const first = await signedIn(server, customerA);
      const second = await signedIn(server, customerB);
      await linkChat(first, 5001);
      await linkChat(second, 5001);
      expect(await chatOf(first.id)).toBeNull();
      expect(await chatOf(second.id)).toBe('5001');
    });

    it('ignores other updates and non-private chats but still answers 200', async () => {
      const customer = await signedIn(server, customerA);
      const code = await linkCode(customer.agent);
      const group = await request(server)
        .post('/api/telegram/webhook')
        .set('X-Telegram-Bot-Api-Secret-Token', ENV.TELEGRAM_WEBHOOK_SECRET)
        .send({ update_id: 2, message: { chat: { id: -100, type: 'group' }, text: `/start ${code}` } });
      expect(group.status).toBe(200);
      const edited = await request(server)
        .post('/api/telegram/webhook')
        .set('X-Telegram-Bot-Api-Secret-Token', ENV.TELEGRAM_WEBHOOK_SECRET)
        .send({ update_id: 3, edited_message: {} });
      expect(edited.status).toBe(200);
      expect((await update(5001, 'salom')).status).toBe(200);
      expect(await sent()).toEqual([]);
      expect(await chatOf(customer.id)).toBeNull();
    });

    it('unlinks with /stop and with the site button', async () => {
      const customer = await signedIn(server, customerA);
      await linkChat(customer, 5001);
      await update(5001, '/stop');
      expect(await sent()).toEqual([{ chatId: '5001', text: STOPPED }]);
      expect(await chatOf(customer.id)).toBeNull();

      await linkChat(customer, 5001);
      const res = await customer.agent.delete('/api/telegram/link');
      expect(res.status).toBe(204);
      expect(await chatOf(customer.id)).toBeNull();
      expect((await customer.agent.get('/api/telegram')).body).toMatchObject({ linked: false });
    });
  });

  describe('customer notices', () => {
    it('tells the customer the master took and finished the order', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(server, prisma, masterA, chilonzor);
      await linkChat(customer, 7001);
      const orderId = await takenOrder(customer, master);
      const link = `https://hs.example/mijoz/buyurtmalar/${orderId}`;
      const taken = await sentTo('7001');
      expect(taken).toHaveLength(1);
      expect(taken[0]).toContain(`Buyurtma №${orderId} (Rozetka yoki kalit almashtirish)`);
      expect(taken[0]).toContain('usta Jasur buyurtmani oldi');
      expect(taken[0].endsWith(link)).toBe(true);

      await clearSent();
      const finished = await master.agent
        .post(`/api/master/orders/${orderId}/finish`)
        .send({ amount: 60_000 });
      expect(finished.status).toBe(200);
      const done = await sent();
      expect(done).toHaveLength(1);
      expect(done[0].chatId).toBe('7001');
      expect(done[0].text).toContain('usta ishni tugatdi');
      expect(done[0].text).toContain('tasdiqlang');
      expect(done[0].text.endsWith(link)).toBe(true);
    });

    it('does not repeat the take notice when the master takes the same order again', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(server, prisma, masterA, chilonzor);
      await linkChat(customer, 7001);
      const orderId = await takenOrder(customer, master);
      expect((await master.agent.post(`/api/master/orders/${orderId}/take`)).status).toBe(200);
      expect(await sentTo('7001')).toHaveLength(1);
    });

    it('forwards the first 200 characters of a master chat message to the customer', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(server, prisma, masterA, chilonzor);
      await linkChat(customer, 7001);
      const orderId = await takenOrder(customer, master);
      await clearSent();
      const text = `${'a'.repeat(200)}ZZZZ`;
      const res = await master.agent.post(`/api/master/orders/${orderId}/messages`).send({ text });
      expect(res.status).toBe(200);
      const messages = await sent();
      expect(messages).toHaveLength(1);
      expect(messages[0].chatId).toBe('7001');
      expect(messages[0].text).toContain('ustadan yangi xabar');
      expect(messages[0].text).toContain(`«${'a'.repeat(200)}…»`);
      expect(messages[0].text).not.toContain('Z');
      expect(messages[0].text.endsWith(`https://hs.example/mijoz/buyurtmalar/${orderId}`)).toBe(true);
    });

    it('sends nothing to a customer without a linked chat', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(server, prisma, masterA, chilonzor);
      const orderId = await takenOrder(customer, master);
      await master.agent.post(`/api/master/orders/${orderId}/messages`).send({ text: 'Salom' });
      expect(await sent()).toEqual([]);
    });
  });

  describe('master notices', () => {
    it('announces a new order only to approved subscribed masters of that district and category', async () => {
      const customer = await signedIn(server, customerA);
      const yunusobod = (await prisma.district.findUniqueOrThrow({ where: { slug: 'yunusobod' } })).id;
      const fit = await approvedMaster(server, prisma, masterA, chilonzor);
      const expired = await approvedMaster(server, prisma, masterB, chilonzor);
      const elsewhere = await approvedMaster(server, prisma, masterC, yunusobod);
      const plumber = await approvedMaster(server, prisma, masterD, chilonzor);
      const suspended = await approvedMaster(server, prisma, masterE, chilonzor);
      await prisma.masterProfile.update({
        where: { userId: expired.id },
        data: { subscribedUntil: new Date(Date.now() - DAY) },
      });
      await prisma.masterProfile.update({
        where: { userId: plumber.id },
        data: { categories: ['santexnika'] },
      });
      await prisma.masterProfile.update({ where: { userId: suspended.id }, data: { status: 'SUSPENDED' } });
      const chats = [fit, expired, elsewhere, plumber, suspended].map((master, index) => ({
        id: master.id,
        chat: String(8001 + index),
      }));
      for (const { id, chat } of chats) {
        await prisma.user.update({ where: { id }, data: { telegramChatId: chat } });
      }

      const orderId = await placeOrder(customer.agent, chilonzor, 'elektrSocket', true);
      const messages = await sent();
      expect(messages).toEqual([
        {
          chatId: '8001',
          text: `Yangi buyurtma №${orderId} (shoshilinch): Rozetka yoki kalit almashtirish, Chilonzor tumani.\nhttps://panel.hs.example/usta/yangi/${orderId}`,
        },
      ]);
    });

    it('tells the master the admin assigned an order', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(server, prisma, masterA, chilonzor);
      const adminA = await adminAgent(server, prisma);
      const orderId = await placeOrder(customer.agent, chilonzor);
      await linkChat(master, 9001);
      const res = await adminA.post(`/api/admin/orders/${orderId}/assign`).send({ masterId: master.id });
      expect(res.status).toBe(200);
      const messages = await sent();
      expect(messages).toHaveLength(1);
      expect(messages[0].chatId).toBe('9001');
      expect(messages[0].text).toContain(`Admin sizga buyurtma №${orderId} ni biriktirdi`);
      expect(messages[0].text.endsWith(`https://panel.hs.example/usta/buyurtmalar/${orderId}`)).toBe(true);
    });

    it('tells the master the customer cancelled the order', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(server, prisma, masterA, chilonzor);
      const orderId = await takenOrder(customer, master);
      await linkChat(master, 9001);
      const res = await customer.agent
        .post(`/api/orders/${orderId}/cancel`)
        .send({ reason: 'Rejalar o‘zgardi' });
      expect(res.status).toBe(200);
      const messages = await sent();
      expect(messages).toHaveLength(1);
      expect(messages[0].chatId).toBe('9001');
      expect(messages[0].text).toContain('mijoz buyurtmani bekor qildi');
      expect(messages[0].text.endsWith(`https://panel.hs.example/usta/buyurtmalar/${orderId}`)).toBe(true);
    });

    it('sends nothing when a customer cancels an order nobody took', async () => {
      const customer = await signedIn(server, customerA);
      await approvedMaster(server, prisma, masterA, chilonzor);
      const orderId = await placeOrder(customer.agent, chilonzor);
      await clearSent();
      await customer.agent.post(`/api/orders/${orderId}/cancel`).send({ reason: 'Rejalar o‘zgardi' });
      expect(await sent()).toEqual([]);
    });

    it('forwards a customer chat message to the master', async () => {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(server, prisma, masterA, chilonzor);
      const orderId = await takenOrder(customer, master);
      await linkChat(master, 9001);
      await customer.agent.post(`/api/orders/${orderId}/messages`).send({ text: 'Domofon 12' });
      expect(await sent()).toEqual([
        {
          chatId: '9001',
          text: `Buyurtma №${orderId} (Rozetka yoki kalit almashtirish): mijozdan yangi xabar.\n«Domofon 12»\nhttps://panel.hs.example/usta/buyurtmalar/${orderId}`,
        },
      ]);
    });
  });

  it('forgets the chat when Telegram says the user blocked the bot', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    await linkChat(customer, 7001);
    status = 403;
    const orderId = await takenOrder(customer, master);
    expect(await sentTo('7001')).toHaveLength(1);
    expect(await chatOf(customer.id)).toBeNull();
    expect(
      (await master.agent.post(`/api/master/orders/${orderId}/finish`).send({ amount: 60_000 })).status,
    ).toBe(200);
    expect(await sentTo('7001')).toHaveLength(1);
  });

  it('keeps the request working when Telegram is unreachable', async () => {
    const customer = await signedIn(server, customerA);
    const master = await approvedMaster(server, prisma, masterA, chilonzor);
    await linkChat(customer, 7001);
    fetchMock.mockRejectedValueOnce(new Error('fetch failed'));
    const orderId = await placeOrder(customer.agent, chilonzor);
    const res = await master.agent.post(`/api/master/orders/${orderId}/take`);
    expect(res.status).toBe(200);
    await telegram.idle();
    expect(await chatOf(customer.id)).toBe('7001');
  });

  it('turns everything off without a bot token', async () => {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.TELEGRAM_BOT_TOKEN;
    try {
      const customer = await signedIn(server, customerA);
      const master = await approvedMaster(server, prisma, masterA, chilonzor);
      await prisma.user.update({ where: { id: customer.id }, data: { telegramChatId: '7001' } });
      await prisma.user.update({ where: { id: master.id }, data: { telegramChatId: '9001' } });
      expect((await customer.agent.get('/api/telegram')).body).toEqual({
        enabled: false,
        botUsername: null,
        linked: false,
      });
      const link = await customer.agent.post('/api/telegram/link');
      expect(link.status).toBe(404);
      expect(link.body).toEqual({ code: 'TELEGRAM_DISABLED', message: "Telegram xabarlari hozircha o'chiq" });
      expect((await customer.agent.delete('/api/telegram/link')).status).toBe(404);
      expect((await update(7001, '/stop')).status).toBe(403);
      const orderId = await takenOrder(customer, master);
      await customer.agent.post(`/api/orders/${orderId}/messages`).send({ text: 'Salom' });
      await telegram.idle();
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      process.env.TELEGRAM_BOT_TOKEN = token;
    }
  });
  describe('password reset', () => {
    function contact(chatId: number, phone: string, ownerId = chatId) {
      return request(server)
        .post('/api/telegram/webhook')
        .set('X-Telegram-Bot-Api-Secret-Token', ENV.TELEGRAM_WEBHOOK_SECRET)
        .send({
          update_id: 2,
          message: {
            message_id: 2,
            from: { id: chatId },
            chat: { id: chatId, type: 'private' },
            contact: { phone_number: phone, user_id: ownerId, first_name: 'A' },
          },
        });
    }

    function markups(): unknown[] {
      return fetchMock.mock.calls.map(([, init]: [string, RequestInit]) => JSON.parse(String(init.body)).reply_markup);
    }

    async function resetLink(chatId: number, phone: string): Promise<string> {
      expect((await contact(chatId, phone)).status).toBe(200);
      const [message] = await sentTo(String(chatId));
      const url = message?.match(/https:\/\/\S+/)?.[0] ?? '';
      await clearSent();
      return url;
    }

    function tokenOf(url: string): string {
      return url.split('/parolni-tiklash/')[1] ?? '';
    }

    it('shows the bot username in public settings', async () => {
      const res = await request(server).get('/api/settings');
      expect(res.body.telegramBot).toBe('hs_test_bot');
    });

    it('asks for the phone number with a contact button', async () => {
      await update(7001, '/start reset');
      await update(7001, '/reset');
      const texts = await sentTo('7001');
      expect(texts).toHaveLength(2);
      expect(texts[0]).toContain('Raqamni yuborish');
      expect(markups()[0]).toEqual({
        keyboard: [[{ text: '📱 Raqamni yuborish', request_contact: true }]],
        resize_keyboard: true,
        one_time_keyboard: true,
      });
    });

    it('sends a one-time link that sets a new password and signs in', async () => {
      const customer = await signedIn(server, customerA);
      const url = await resetLink(7001, '998901234567');
      expect(url).toMatch(/^https:\/\/hs\.example\/parolni-tiklash\/[A-Za-z0-9_-]{32}$/);
      const stored = await prisma.passwordReset.findFirstOrThrow({ where: { userId: customer.id } });
      expect(stored.tokenHash).not.toBe(tokenOf(url));

      const fresh = request.agent(server);
      const res = await fresh.post('/api/auth/reset-password').send({ token: tokenOf(url), password: 'yangiParol99' });
      expect(res.status).toBe(200);
      expect(res.body.user).toMatchObject({ id: customer.id, role: 'CUSTOMER' });
      expect((await fresh.get('/api/auth/me')).status).toBe(200);
      expect((await customer.agent.get('/api/auth/me')).status).toBe(401);

      const login = (password: string) =>
        request(server).post('/api/auth/login').send({ phone: customerA.phone, password });
      expect((await login(customerA.password)).status).toBe(401);
      expect((await login('yangiParol99')).status).toBe(200);

      const again = await request(server)
        .post('/api/auth/reset-password')
        .send({ token: tokenOf(url), password: 'boshqaParol1' });
      expect(again.status).toBe(400);
      expect(again.body.code).toBe('RESET_INVALID');
      expect(await prisma.passwordReset.count()).toBe(0);
    });

    it('links masters to the panel and keeps only the newest link', async () => {
      await signedIn(server, masterA);
      const first = await resetLink(7002, '+998 90 111 22 33');
      const second = await resetLink(7002, '998901112233');
      expect(second).toMatch(/^https:\/\/panel\.hs\.example\/parolni-tiklash\//);
      const old = await request(server)
        .post('/api/auth/reset-password')
        .send({ token: tokenOf(first), password: 'yangiParol99' });
      expect(old.body.code).toBe('RESET_INVALID');
      const ok = await request(server)
        .post('/api/auth/reset-password')
        .send({ token: tokenOf(second), password: 'yangiParol99' });
      expect(ok.status).toBe(200);
    });

    it("refuses someone else's contact and unknown numbers", async () => {
      await signedIn(server, customerA);
      await contact(7003, '998901234567', 9999);
      await contact(7003, '998909999999');
      const texts = await sentTo('7003');
      expect(texts[0]).toContain("o'z raqamingizni");
      expect(texts[1]).toContain('topilmadi');
      expect(markups()).toEqual([{ remove_keyboard: true }, { remove_keyboard: true }]);
      expect(await prisma.passwordReset.count()).toBe(0);
    });

    it('rejects expired, unknown and missing tokens and short passwords', async () => {
      await signedIn(server, customerA);
      const url = await resetLink(7001, '998901234567');
      const post = (body: object) => request(server).post('/api/auth/reset-password').send(body);
      expect((await post({ token: tokenOf(url), password: 'qisqa' })).body.code).toBe('PASSWORD_SHORT');
      await prisma.passwordReset.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
      expect((await post({ token: tokenOf(url), password: 'yangiParol99' })).body.code).toBe('RESET_INVALID');
      expect((await post({ token: 'nonexistent', password: 'yangiParol99' })).body.code).toBe('RESET_INVALID');
      expect((await post({ password: 'yangiParol99' })).body.code).toBe('RESET_INVALID');
      const login = await request(server)
        .post('/api/auth/login')
        .send({ phone: customerA.phone, password: customerA.password });
      expect(login.status).toBe(200);
    });
  });
});
