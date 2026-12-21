import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { createApp } from '../src/app.factory';
import { resetDb } from './helpers/db';
import { createMaster, masterA, registerUser } from './helpers/auth';

const valid = { phone: '90 123 45 67', password: 'parol12345', fullName: 'Ali Valiyev', role: 'CUSTOMER' };
const SHORT_PASSWORD = "Parol kamida 8 ta belgidan iborat bo'lsin";
const PHONE_MESSAGE = "Telefon raqam noto'g'ri. Namuna: +998 90 123 45 67";
const BAD_CREDENTIALS = "Telefon yoki parol noto'g'ri";
const BAD_REQUEST = "So'rov noto'g'ri tuzilgan. Sahifani yangilab, qayta urinib ko'ring";
const SUSPENDED = {
  code: 'ACCOUNT_SUSPENDED',
  message: "Hisobingiz vaqtincha to'xtatilgan. Qo'llab-quvvatlashga murojaat qiling",
};
const CHANGE_REQUIRED = { code: 'PASSWORD_CHANGE_REQUIRED', message: "Avval yangi parol o'rnating" };
const customer = {
  id: 1,
  phone: '+998901234567',
  fullName: 'Ali Valiyev',
  role: 'CUSTOMER',
  masterStatus: null,
  mustChangePassword: false,
};

describe('auth', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let agent: ReturnType<typeof request.agent>;
  const prisma = new PrismaClient();

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    server = app.getHttpServer();
  });

  beforeEach(async () => {
    await resetDb(prisma);
    agent = request.agent(server);
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('registers a customer in one step and opens a session', async () => {
    const res = await registerUser(agent, valid);
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ user: customer });
    expect(res.headers['set-cookie']).toHaveLength(1);
    expect(res.headers['set-cookie'][0]).toMatch(/^hs_session=.+; .*HttpOnly.*SameSite=Lax/i);
    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user).toEqual(res.body.user);
  });

  it('keeps the phone in +998 form', async () => {
    const res = await registerUser(agent, { ...valid, phone: ' (90) 123-45-67 ' });
    expect(res.status).toBe(201);
    expect(res.body.user.phone).toBe('+998901234567');
    expect((await prisma.user.findFirstOrThrow()).phone).toBe('+998901234567');
  });

  it('sets the session cookie with exactly the agreed attributes', async () => {
    const res = await registerUser(agent, valid);
    const attributes: string[] = res.headers['set-cookie'][0]
      .split('; ')
      .slice(1)
      .map((a: string) => a.toLowerCase());
    expect(attributes).toEqual(expect.arrayContaining(['path=/', 'max-age=604800', 'httponly', 'samesite=lax']));
    expect(attributes).not.toContain('secure');
    expect(attributes.filter((a) => !a.startsWith('expires='))).toHaveLength(4);
  });

  it('marks the cookie Secure only in production', async () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const res = await registerUser(agent, valid);
      expect(res.headers['set-cookie'][0]).toMatch(/; Secure/i);
    } finally {
      process.env.NODE_ENV = previous;
    }
  });

  it('registers a customer when no role is sent', async () => {
    const res = await agent
      .post('/api/auth/register')
      .send({ phone: valid.phone, password: valid.password, fullName: valid.fullName });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ user: customer });
    expect(await prisma.masterProfile.count()).toBe(0);
  });

  it('never stores or returns the password', async () => {
    const res = await registerUser(agent, valid);
    expect(JSON.stringify(res.body)).not.toMatch(/parol12345|passwordHash/);
    const row = await prisma.user.findFirstOrThrow();
    expect(row.passwordHash).not.toContain('parol12345');
    expect(await bcrypt.compare('parol12345', row.passwordHash)).toBe(true);
  });

  it.each([
    [{ phone: '+7 901 234 56 78' }, 'PHONE_INVALID', PHONE_MESSAGE],
    [{ phone: 'ali@example.com' }, 'PHONE_INVALID', PHONE_MESSAGE],
    [{ phone: '90123456' }, 'PHONE_INVALID', PHONE_MESSAGE],
    [{ phone: 901234567 }, 'PHONE_INVALID', PHONE_MESSAGE],
    [{ fullName: ' ' }, 'NAME_INVALID', 'Ismingizni kiriting'],
    [{ fullName: 'A' }, 'NAME_INVALID', 'Ismingizni kiriting'],
    [{ fullName: 'A'.repeat(81) }, 'NAME_INVALID', 'Ismingizni kiriting'],
    [{ password: '1234567' }, 'PASSWORD_SHORT', SHORT_PASSWORD],
    [{ password: 'я'.repeat(37) }, 'PASSWORD_LONG', 'Parol juda uzun'],
    [{ password: 'a'.repeat(73) }, 'PASSWORD_LONG', 'Parol juda uzun'],
    [{ role: 'MASTER' }, 'ROLE_INVALID', "Rol noto'g'ri"],
    [{ role: 'ADMIN' }, 'ROLE_INVALID', "Rol noto'g'ri"],
    [{ role: null }, 'ROLE_INVALID', "Rol noto'g'ri"],
    [{ role: 'BOSS' }, 'ROLE_INVALID', "Rol noto'g'ri"],
  ])('rejects %j', async (patch, code, message) => {
    const res = await agent.post('/api/auth/register').send({ ...valid, ...patch });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ code, message });
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(await prisma.user.count()).toBe(0);
    expect(await prisma.masterProfile.count()).toBe(0);
  });

  it.each([
    ['phone', 'PHONE_INVALID'],
    ['fullName', 'NAME_INVALID'],
    ['password', 'PASSWORD_SHORT'],
  ])('answers a missing %s with %s', async (field, code) => {
    const body: Record<string, string> = { ...valid };
    delete body[field];
    const res = await agent.post('/api/auth/register').send(body);
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ code });
  });

  it('answers a body that is not an object with PHONE_INVALID', async () => {
    const res = await agent.post('/api/auth/register').send([valid]);
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ code: 'PHONE_INVALID' });
  });

  it('accepts a 72-byte password and rejects a non-string one', async () => {
    const ok = await registerUser(agent, { ...valid, password: 'я'.repeat(36) });
    expect(ok.status).toBe(201);
    const res = await request(server)
      .post('/api/auth/register')
      .send({ ...valid, phone: '90 111 22 33', password: 12345678 });
    expect(res.body).toMatchObject({ code: 'PASSWORD_SHORT' });
  });

  it('rejects a NUL character in a registration field with the field code', async () => {
    const cases: Array<[Record<string, string>, string]> = [
      [{ phone: '90 123 45 67\u0000' }, 'PHONE_INVALID'],
      [{ fullName: 'Ali\u0000 Valiyev' }, 'NAME_INVALID'],
      [{ password: 'parol\u000012345' }, 'PASSWORD_SHORT'],
    ];
    for (const [extra, code] of cases) {
      const res = await request(server).post('/api/auth/register').send({ ...valid, ...extra });
      expect({ extra, status: res.status, code: res.body.code }).toEqual({ extra, status: 400, code });
    }
    expect(await prisma.user.count()).toBe(0);
  });

  it('answers a malformed JSON body in the common error shape', async () => {
    for (const path of ['register', 'login']) {
      const res = await request(server).post(`/api/auth/${path}`).set('Content-Type', 'application/json').send('{"phone":');
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ code: 'BAD_REQUEST', message: BAD_REQUEST });
    }
  });

  it('rejects a phone that is already registered, in any spelling', async () => {
    expect((await registerUser(request(server), valid)).status).toBe(201);
    for (const phone of ['+998 90 123 45 67', '998901234567', '(90) 123-45-67']) {
      const res = await registerUser(request(server), { ...valid, phone, fullName: 'Vali Aliyev' });
      expect(res.status).toBe(409);
      expect(res.body).toEqual({ code: 'PHONE_TAKEN', message: "Bu raqam ro'yxatdan o'tgan" });
      expect(res.headers['set-cookie']).toBeUndefined();
    }
    expect(await prisma.user.count()).toBe(1);
    expect(await prisma.masterProfile.count()).toBe(0);
  });

  it('answers PHONE_TAKEN when two registrations of one phone race', async () => {
    const results = await Promise.all([registerUser(request(server), valid), registerUser(request(server), valid)]);
    expect(results.map((res) => res.status).sort()).toEqual([201, 409]);
    expect(results.find((res) => res.status === 409)?.body).toMatchObject({ code: 'PHONE_TAKEN' });
    expect(await prisma.user.count()).toBe(1);
  });

  it('logs in with the phone in any spelling and gives one message for every wrong pair', async () => {
    await registerUser(request(server), valid);
    const ok = await agent.post('/api/auth/login').send({ phone: ' +998 (90) 123-45-67 ', password: 'parol12345' });
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ user: customer });
    expect(ok.headers['set-cookie'][0]).toMatch(/^hs_session=/);
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    const bodies = [
      { phone: '+998901234567', password: 'xato-parol' },
      { phone: '+998901112233', password: 'parol12345' },
      { phone: 'abc', password: 'parol12345' },
      { phone: 901234567, password: 'parol12345' },
      { email: 'ali@example.com', password: 'parol12345' },
      { phone: '+998901234567', password: 'parol12345' + 'x'.repeat(70) },
      { phone: '+998901234567', password: 12345678 },
      { phone: '+998901234567', password: 'parol12345\u0000' },
      { phone: '+998901234567\u0000', password: 'parol12345' },
      { phone: '+998901234567' },
      {},
    ];
    for (const body of bodies) {
      const res = await request(server).post('/api/auth/login').send(body);
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ code: 'BAD_CREDENTIALS', message: BAD_CREDENTIALS });
      expect(res.headers['set-cookie']).toBeUndefined();
    }
  });

  it('checks a password hash for an unknown or malformed phone as well', async () => {
    await registerUser(request(server), valid);
    const compare = jest.spyOn(bcrypt, 'compare');
    try {
      for (const body of [
        { phone: '+998901234567', password: 'xato-parol' },
        { phone: '+998901112233', password: 'xato-parol' },
        { phone: 'abc', password: 'xato-parol' },
        { email: 'ali@example.com', password: 'xato-parol' },
      ]) {
        compare.mockClear();
        expect((await request(server).post('/api/auth/login').send(body)).status).toBe(401);
        expect(compare).toHaveBeenCalledTimes(1);
      }
    } finally {
      compare.mockRestore();
    }
  });

  it.each(['register/start', 'register/verify', 'password/start', 'password/reset'])(
    'no longer has the code route %s',
    async (path) => {
      const res = await request(server).post(`/api/auth/${path}`).send(valid);
      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({ code: 'NOT_FOUND' });
      expect(await prisma.user.count()).toBe(0);
    },
  );

  it('closes the session on logout and when the user is deleted', async () => {
    await registerUser(agent, valid);
    expect((await agent.post('/api/auth/logout')).status).toBe(204);
    const afterLogout = await agent.get('/api/auth/me');
    expect(afterLogout.status).toBe(401);
    expect(afterLogout.body).toEqual({ code: 'UNAUTHENTICATED', message: 'Avval tizimga kiring' });
    expect((await agent.post('/api/auth/login').send({ phone: valid.phone, password: valid.password })).status).toBe(200);
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    await prisma.user.deleteMany();
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('rejects an old cookie after the user is deleted, even from a plain request', async () => {
    const res = await registerUser(agent, valid);
    const cookie = res.headers['set-cookie'][0].split(';')[0];
    expect((await request(server).get('/api/auth/me').set('Cookie', cookie)).status).toBe(200);
    await prisma.user.deleteMany();
    const after = await request(server).get('/api/auth/me').set('Cookie', cookie);
    expect(after.status).toBe(401);
    expect(after.body).toMatchObject({ code: 'UNAUTHENTICATED' });
  });

  it('rejects a missing, forged or garbage cookie', async () => {
    expect((await request(server).get('/api/auth/me')).status).toBe(401);
    for (const cookie of ['hs_session=abc', 'hs_session=a.b.c', 'hs_session=']) {
      const res = await request(server).get('/api/auth/me').set('Cookie', cookie);
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ code: 'UNAUTHENTICATED', message: 'Avval tizimga kiring' });
    }
  });

  it('rejects a validly signed token whose session version is missing or stale', async () => {
    await registerUser(agent, valid);
    const jwt = new JwtService({ secret: process.env.JWT_SECRET, signOptions: { algorithm: 'HS256' } });
    const tokens = [await jwt.signAsync({ sub: 1, role: 'CUSTOMER' }), await jwt.signAsync({ sub: 1, role: 'CUSTOMER', sv: 1 })];
    for (const token of tokens) {
      const res = await request(server).get('/api/auth/me').set('Cookie', `hs_session=${token}`);
      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({ code: 'UNAUTHENTICATED' });
    }
    const current = await jwt.signAsync({ sub: 1, role: 'CUSTOMER', sv: 0 });
    expect((await request(server).get('/api/auth/me').set('Cookie', `hs_session=${current}`)).status).toBe(200);
  });

  it('closes old sessions when the session version goes up', async () => {
    const res = await registerUser(agent, valid);
    const cookie = res.headers['set-cookie'][0].split(';')[0];
    await prisma.user.updateMany({ data: { sessionVersion: { increment: 1 } } });
    const after = await request(server).get('/api/auth/me').set('Cookie', cookie);
    expect(after.status).toBe(401);
    expect(after.body).toMatchObject({ code: 'UNAUTHENTICATED' });
    expect((await agent.post('/api/auth/login').send({ phone: valid.phone, password: valid.password })).status).toBe(200);
    expect((await agent.get('/api/auth/me')).status).toBe(200);
  });

  it('shows a changed master status on the next request', async () => {
    await createMaster(masterA);
    const login = await agent
      .post('/api/auth/login')
      .send({ phone: masterA.phone, password: masterA.password });
    expect(login.body.user).toMatchObject({
      role: 'MASTER',
      masterStatus: 'PENDING',
      mustChangePassword: false,
    });
    await prisma.masterProfile.updateMany({ data: { status: 'APPROVED' } });
    expect((await agent.get('/api/auth/me')).body.user.masterStatus).toBe('APPROVED');
  });

  it('refuses a suspended master, but only when the password is right', async () => {
    const id = await createMaster(masterA);
    await prisma.masterProfile.update({ where: { userId: id }, data: { status: 'SUSPENDED' } });
    const wrong = await agent.post('/api/auth/login').send({ phone: masterA.phone, password: 'xato-parol' });
    expect(wrong.status).toBe(401);
    expect(wrong.body).toEqual({ code: 'BAD_CREDENTIALS', message: BAD_CREDENTIALS });
    const res = await agent
      .post('/api/auth/login')
      .send({ phone: masterA.phone, password: masterA.password });
    expect(res.status).toBe(403);
    expect(res.body).toEqual(SUSPENDED);
    expect(res.headers['set-cookie']).toBeUndefined();
    expect((await agent.get('/api/auth/me')).status).toBe(401);
    await prisma.masterProfile.update({ where: { userId: id }, data: { status: 'APPROVED' } });
    const back = await agent
      .post('/api/auth/login')
      .send({ phone: masterA.phone, password: masterA.password });
    expect(back.status).toBe(200);
  });

  it('stops a suspended master even when his session is still valid', async () => {
    const id = await createMaster(masterA);
    await agent.post('/api/auth/login').send({ phone: masterA.phone, password: masterA.password });
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    await prisma.masterProfile.update({ where: { userId: id }, data: { status: 'SUSPENDED' } });
    for (const res of [
      await agent.get('/api/auth/me'),
      await agent.get('/api/master/orders'),
      await agent.get('/api/master/orders/available'),
      await agent
        .post('/api/auth/change-password')
        .send({ currentPassword: masterA.password, newPassword: 'yangi-parol-1' }),
    ]) {
      expect(res.status).toBe(403);
      expect(res.body).toEqual(SUSPENDED);
      expect(res.headers['set-cookie']).toBeUndefined();
    }
    expect((await prisma.user.findUniqueOrThrow({ where: { id } })).sessionVersion).toBe(0);
    await prisma.masterProfile.update({ where: { userId: id }, data: { status: 'APPROVED' } });
    expect((await agent.get('/api/auth/me')).status).toBe(200);
  });

  it('takes the role from the database, not from the cookie', async () => {
    await registerUser(agent, valid);
    await prisma.user.updateMany({ data: { role: 'ADMIN' } });
    expect((await agent.get('/api/auth/me')).body.user.role).toBe('ADMIN');
  });

  describe('change password', () => {
    const next = 'yangi-parol-1';

    function change(client: { post(url: string): request.Test }, body: unknown): request.Test {
      return client.post('/api/auth/change-password').send(body as object);
    }

    it('sets the new password, gives a new cookie and ends the other sessions', async () => {
      const opened = await registerUser(agent, valid);
      const oldCookie = opened.headers['set-cookie'][0].split(';')[0];
      await prisma.user.updateMany({ data: { mustChangePassword: true } });
      expect((await agent.get('/api/auth/me')).body.user).toEqual({ ...customer, mustChangePassword: true });
      const res = await change(agent, { currentPassword: valid.password, newPassword: next });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ user: customer });
      expect(res.headers['set-cookie']).toHaveLength(1);
      expect(res.headers['set-cookie'][0]).toMatch(/^hs_session=.+; .*HttpOnly.*SameSite=Lax/i);
      expect(res.headers['set-cookie'][0].split(';')[0]).not.toBe(oldCookie);
      expect(JSON.stringify(res.body)).not.toMatch(/parol|passwordHash/);
      const row = await prisma.user.findFirstOrThrow();
      expect(row).toMatchObject({ mustChangePassword: false, sessionVersion: 1 });
      expect(await bcrypt.compare(next, row.passwordHash)).toBe(true);
      expect((await agent.get('/api/auth/me')).body).toEqual({ user: customer });
      const stale = await request(server).get('/api/auth/me').set('Cookie', oldCookie);
      expect(stale.status).toBe(401);
      expect(stale.body).toMatchObject({ code: 'UNAUTHENTICATED' });
      const oldLogin = await request(server)
        .post('/api/auth/login')
        .send({ phone: valid.phone, password: valid.password });
      expect(oldLogin.status).toBe(401);
      const newLogin = await request(server)
        .post('/api/auth/login')
        .send({ phone: valid.phone, password: next });
      expect(newLogin.status).toBe(200);
    });

    it.each([
      [{ currentPassword: 'xato-parol', newPassword: next }, 'PASSWORD_WRONG', "Joriy parol noto'g'ri"],
      [{ newPassword: next }, 'PASSWORD_WRONG', "Joriy parol noto'g'ri"],
      [{ currentPassword: 12345678, newPassword: next }, 'PASSWORD_WRONG', "Joriy parol noto'g'ri"],
      [
        { currentPassword: valid.password + 'x'.repeat(70), newPassword: next },
        'PASSWORD_WRONG',
        "Joriy parol noto'g'ri",
      ],
      [{ currentPassword: valid.password, newPassword: '1234567' }, 'PASSWORD_SHORT', SHORT_PASSWORD],
      [{ currentPassword: valid.password }, 'PASSWORD_SHORT', SHORT_PASSWORD],
      [{ currentPassword: valid.password, newPassword: 12345678 }, 'PASSWORD_SHORT', SHORT_PASSWORD],
      [
        { currentPassword: valid.password, newPassword: 'parol\u000012345' },
        'PASSWORD_SHORT',
        SHORT_PASSWORD,
      ],
      [{ currentPassword: valid.password, newPassword: 'a'.repeat(73) }, 'PASSWORD_LONG', 'Parol juda uzun'],
      [
        { currentPassword: valid.password, newPassword: valid.password },
        'PASSWORD_SAME',
        'Yangi parol eskisidan farq qilsin',
      ],
      [[], 'PASSWORD_SHORT', SHORT_PASSWORD],
    ])('rejects %j', async (body, code, message) => {
      await registerUser(agent, valid);
      const before = await prisma.user.findFirstOrThrow();
      const res = await change(agent, body);
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ code, message });
      expect(res.headers['set-cookie']).toBeUndefined();
      const after = await prisma.user.findFirstOrThrow();
      expect(after.passwordHash).toBe(before.passwordHash);
      expect(after.sessionVersion).toBe(0);
      expect((await agent.get('/api/auth/me')).status).toBe(200);
    });

    it('needs a session', async () => {
      const res = await change(request(server), { currentPassword: valid.password, newPassword: next });
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ code: 'UNAUTHENTICATED', message: 'Avval tizimga kiring' });
    });

    it('keeps a user who must change the password out of everything but the auth routes', async () => {
      await registerUser(agent, valid);
      expect((await agent.get('/api/orders')).status).toBe(200);
      await prisma.user.updateMany({ data: { mustChangePassword: true } });
      for (const res of [
        await agent.get('/api/orders'),
        await agent.post('/api/orders').send({}),
        await agent.get('/api/addresses'),
        await agent.get('/api/geo/reverse?lat=41.3&lon=69.2'),
        await agent.get('/api/master/profile'),
        await agent.get('/api/admin/overview'),
      ]) {
        expect(res.status).toBe(403);
        expect(res.body).toEqual(CHANGE_REQUIRED);
      }
      const me = await agent.get('/api/auth/me');
      expect(me.status).toBe(200);
      expect(me.body.user.mustChangePassword).toBe(true);
      expect((await change(agent, { currentPassword: valid.password, newPassword: next })).status).toBe(200);
      expect((await agent.get('/api/orders')).status).toBe(200);
    });

    it('holds back a master and an admin the same way, and still lets them sign out', async () => {
      await createMaster(masterA);
      await prisma.user.create({
        data: { phone: '+998907770000', passwordHash: 'x', fullName: 'Admin', role: 'ADMIN' },
      });
      const { passwordHash } = await prisma.user.findUniqueOrThrow({ where: { phone: masterA.phone } });
      await prisma.user.updateMany({ data: { passwordHash, mustChangePassword: true } });
      for (const [phone, path] of [
        [masterA.phone, '/api/master/profile'],
        [masterA.phone, '/api/master/orders'],
        ['+998907770000', '/api/admin/overview'],
        ['+998907770000', '/api/admin/masters'],
      ]) {
        const session = request.agent(server);
        const login = await session.post('/api/auth/login').send({ phone, password: masterA.password });
        expect(login.status).toBe(200);
        expect(login.body.user.mustChangePassword).toBe(true);
        const res = await session.get(path);
        expect(res.status).toBe(403);
        expect(res.body).toEqual(CHANGE_REQUIRED);
        expect((await session.post('/api/auth/logout')).status).toBe(204);
        expect((await session.get('/api/auth/me')).status).toBe(401);
      }
    });
  });
});
