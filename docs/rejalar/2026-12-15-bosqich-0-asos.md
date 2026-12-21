# Home Service, 0-bosqich: asos (papka, baza, kirish, uch rol) — ish rejasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Maqsad:** Mijoz, usta va admin ro'yxatdan o'tib kira oladigan va har biri faqat o'z sahifasini ko'radigan ishlaydigan sayt asosi.

**Tuzilish:** pnpm ish maydoni, ikki ilova: `apps/api` (NestJS, Prisma, PostgreSQL) va `apps/web` (React, Vite, Tailwind). Sessiya — httpOnly cookie ichidagi JWT; brauzer `/api` ga Vite proksi orqali bir xil manzildan murojaat qiladi. Rol tekshiruvi serverda (`RolesGuard`) va saytda (`RequireRole`) ikkalasida bor; hal qiluvchi — server.

**Texnologiyalar (aniq versiyalar, tokzor'da sinalgan):** Node 26, pnpm 9.15.0, TypeScript 5.9.3, NestJS 11.2.7, `@nestjs/jwt` 11.0.2, Prisma 6.19.3, bcryptjs 3.0.3, zod 4.6.6, jest 29.7.0, ts-jest 29.4.14, supertest 7.3.1, React 19.2.0, react-router 7.9.3, `@tanstack/react-query` 5.90.2, Vite 7.1.9, Tailwind 4.1.14, `@vitejs/plugin-react` 5.0.4. Yangi paketlar (`cookie-parser`, `@nestjs/throttler`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `@fontsource-variable/inter`, `@fontsource-variable/space-grotesk`) o'rnatilgan paytdagi oxirgi barqaror versiyada, aniq raqam bilan saqlanadi.

**Loyiha hujjati:** `docs/loyiha-rejasi.md` (bu reja uning 9-bo'limidagi 0-bosqichni bajaradi; ijrochi ikkalasini o'qiydi).

## Umumiy cheklovlar

- Ishchi papka: `C:\Users\Админ\Desktop\home-service`. Git shu papkada allaqachon ochilgan, tarmoq `main`, `origin` ulangan.
- Foydalanuvchi ko'radigan hamma matn o'zbek tilida, lotin yozuvida, shu rejadagi so'zlar bilan aynan.
- Ranglar aynan: ko'k `#1A56FF`, sariq `#FFD60A`, matn `#0B1B3F`, fon `#F2F6FF`, chiziq `#D6E0F5`, xira matn `#52628A`, yashil `#17754A`. Shriftlar: sarlavha Space Grotesk, matn Inter (paketdan, Google'ga so'rovsiz).
- Avval telefon: har sahifa 360 px kenglikda gorizontal aylantirishsiz ishlaydi; bosiladigan narsa kamida 44 px.
- Portlar: API `4020`, sayt `5190`, baza `5433` (tokzor 4010, 5180 va 5432 ni band qiladi). Tokzor'ning 5432 dagi Postgres'iga hech qachon ulanilmaydi.
- `.npmrc`: `save-exact=true`. Paket versiyalari `^` yoki `~` siz.
- Sir saqlanadigan narsa (`.env`, parol, `JWT_SECRET`) git'ga tushmaydi; `.env.example` tushadi.
- `window.alert` va `window.confirm` ishlatilmaydi. Foydalanuvchi matni `innerHTML` bilan qo'yilmaydi.
- Xato javobi shakli har doim `{ "code": string, "message": string }`: `code` — o'zgarmaydigan inglizcha kalit (keyin boshqa tillarga tarjima shu kalit bo'yicha qilinadi), `message` — o'zbekcha matn.
- Saytda ko'rinadigan hamma matn `apps/web/src/i18n/uz.ts` lug'atida turadi; sahifa ichida qattiq yozilgan matn bo'lmaydi. Til qo'shish keyin yangi lug'at fayli bo'ladi. Shu rejadagi «aynan» matnlar lug'atning qiymatlari.
- GitHub'ga push: har vazifaning commit'idan keyin `git push origin main` (Samandar, 2026-12-15). Uzoq repo: `https://github.com/Samandar-dev-hack/home-service.git`.
- `prisma migrate reset` yoki bazani tozalaydigan buyruq faqat `test` sxemasida.

## Tekshiruvda e'tibor

1. Telefon raqam turli ko'rinishda yoziladi (`90 123 45 67`, `998901234567`, `(90) 123-45-67`) yoki boshqa davlatniki bo'ladi — bitta ko'rinishga keltiriladi yoki aniq xato chiqadi. Test: 3-vazifa, 1-qadam.
2. «Ro'yxatdan o'tish» ikki marta bosiladi — bitta hisob ochiladi, tugma kutish paytida bosilmaydi. Test: 3-vazifa (409) va 5-vazifa (tugma o'chiq).
3. Parol 72 baytdan uzun yoki kirill harfli bo'ladi (bcrypt 72 baytdan keyinini tashlab yuboradi) — bayt bo'yicha o'lchanadi va rad etiladi. Test: 3-vazifa, 3-qadam.
4. Kirgan odamning hisobi o'chiriladi yoki usta holati o'zgaradi — keyingi so'rovdayoq hisobga olinadi, eski cookie ishlamaydi. Test: 3-vazifa, 3-qadam.
5. Admin yaratish skripti mijozga tegishli raqam bilan ishga tushiriladi — rad etadi, mijozni admin qilib qo'ymaydi. Test: 4-vazifa, 1-qadam.

---

### Task 1: Ish maydoni va `/api/health`

**Fayllar:**
- Yaratiladi: `package.json`, `pnpm-workspace.yaml`, `.npmrc`, `.gitignore`, `.env.example`
- Yaratiladi: `apps/api/package.json`, `apps/api/tsconfig.json`, `apps/api/nest-cli.json`, `apps/api/jest.config.ts`
- Yaratiladi: `apps/api/src/main.ts`, `apps/api/src/app.module.ts`, `apps/api/src/app.factory.ts`, `apps/api/src/health.controller.ts`
- Test: `apps/api/test/health.spec.ts`

**Bog'lanishlar:**
- Beradi: `createApp(): Promise<INestApplication>` (`app.factory.ts`) — global prefiks `api`, `cookie-parser`, xato filtri (`{code, message}` shakli; noma'lum yo'l — `NOT_FOUND`, kutilmagan xato — 500 `INTERNAL`, `Serverda xato yuz berdi`). `main.ts` va hamma testlar shuni ishlatadi.
- Beradi: ildiz skriptlari `pnpm dev:api`, `pnpm dev:web`, `pnpm test`, `pnpm typecheck`.

- [ ] **1-qadam: Ish maydonini yarating.** Git va `.gitignore` bor — qayta ochilmaydi; `pnpm-workspace.yaml` da `packages: ["apps/*"]`; ildiz `package.json` da `"packageManager": "pnpm@9.15.0"` va skriptlar: `dev:api` → `pnpm --filter api dev`, `dev:web` → `pnpm --filter web dev`, `test` → `pnpm -r test`, `typecheck` → `pnpm -r typecheck`. `.gitignore`: `node_modules`, `dist`, `.env`, `.env.test`, `*.tsbuildinfo`, `uploads`.

- [ ] **2-qadam: Yiqiladigan testni yozing.**

```ts
describe('GET /api/health', () => {
  it('returns ok', async () => {
    const app = await createApp();
    await app.init();
    const res = await request(app.getHttpServer()).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
    await app.close();
  });
  it('answers unknown routes in the common error shape', async () => {
    const app = await createApp();
    await app.init();
    const res = await request(app.getHttpServer()).get('/api/yoq-sahifa');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ message: 'Topilmadi' });
    await app.close();
  });
});
```

- [ ] **3-qadam: Test yiqilishini ko'ring.** `pnpm --filter api test -- health` → FAIL (`createApp` yo'q).
- [ ] **4-qadam: `createApp`, `AppModule`, `HealthController` ni yozing.** `main.ts` `createApp()` ni chaqiradi va `process.env.PORT ?? 4020` ni tinglaydi. jest: `ts-jest`, `testRegex: test/.*\.spec\.ts$`, `--runInBand`.
- [ ] **5-qadam: Test o'tishini ko'ring.** `pnpm --filter api test -- health` → PASS, 2 ta test.
- [ ] **6-qadam: Commit.** `git add -A && git commit -m "Ish maydoni va /api/health"`

---

### Task 2: Baza va jadvallar

**Fayllar:**
- Yaratiladi: `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/*` (Prisma o'zi yaratadi)
- Yaratiladi: `apps/api/src/prisma/prisma.service.ts`, `apps/api/src/prisma/prisma.module.ts`
- Yaratiladi: `apps/api/test/setup-db.ts` (jest `globalSetup`), `apps/api/test/helpers/db.ts`
- O'zgaradi: `apps/api/jest.config.ts`, `apps/api/src/app.module.ts`, `.env.example`, `package.json` (ildiz)
- Yaratiladi: `scripts/db.mjs`
- Test: `apps/api/test/db.spec.ts`

**Bog'lanishlar:**
- Beradi: Prisma modellari

```prisma
enum Role { CUSTOMER MASTER ADMIN }
enum MasterStatus { PENDING APPROVED REJECTED }

model User {
  id            Int            @id @default(autoincrement())
  phone         String         @unique
  passwordHash  String
  fullName      String
  role          Role
  createdAt     DateTime       @default(now())
  masterProfile MasterProfile?
}

model MasterProfile {
  id        Int          @id @default(autoincrement())
  userId    Int          @unique
  user      User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  status    MasterStatus @default(PENDING)
  createdAt DateTime     @default(now())
}
```

- Beradi: `PrismaService` (global `PrismaModule`), test yordamchisi `resetDb(prisma: PrismaClient): Promise<void>` (ikki jadvalni tozalaydi, `id` ni 1 dan boshlaydi).

- [ ] **1-qadam: Bazani boshqaradigan skriptni yozing.** Baza tayyor (2026-12-15): loyihaning o'z Postgres nusxasi, tokzor'nikidan alohida — ma'lumot papkasi `D:\home-service-db\data`, jurnal `D:\home-service-db\postgres.log`, port `5433`, foydalanuvchi va baza nomi `home_service`; `apps/api/.env` va `.env.test` to'ldirilgan. U Windows xizmati emas, kompyuter qayta yonganda o'zi ishga tushmaydi. Shuning uchun `scripts/db.mjs` yoziladi: `node scripts/db.mjs start | stop | status`. `start` — `pg_isready` javob bersa hech narsa qilmaydi, aks holda `pg_ctl -D <data> -l <log> -w start`; `stop` — `pg_ctl -D <data> -m fast stop`; `status` — `ishlayapti` yoki `to'xtagan` deb chiqaradi va shunga mos 0 yoki 1 bilan tugaydi. Postgres dasturlari papkasi `PG_BIN` dan (standart `D:\postgersql\bin`), ma'lumot papkasi `PG_DATA` dan (standart `D:\home-service-db\data`), port `PG_PORT` dan (standart `5433`) olinadi. Ildiz `package.json` skriptlari: `db:start`, `db:stop`, `db:status`; `dev:api` avval `db:start` ni bajaradi. Skript parol o'qimaydi va chiqarmaydi.
- [ ] **2-qadam: `.env.example` ni yozing.** Kalitlar: `DATABASE_URL="postgresql://home_service:PAROL@localhost:5433/home_service?schema=public"`, `JWT_SECRET=` (kamida 32 belgi; yaratish: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`), `PORT=4020`, `BCRYPT_COST=12`, `THROTTLE_LIMIT=5`, `ADMIN_PHONE=`, `ADMIN_PASSWORD=`, `ADMIN_NAME=`. `.env.test` da `?schema=test`, `BCRYPT_COST=4`, `THROTTLE_LIMIT=1000`.
- [ ] **3-qadam: Yiqiladigan testni yozing.**

```ts
it('rejects a second user with the same phone', async () => {
  await prisma.user.create({ data: { phone: '+998901234567', passwordHash: 'x', fullName: 'A', role: 'CUSTOMER' } });
  await expect(
    prisma.user.create({ data: { phone: '+998901234567', passwordHash: 'y', fullName: 'B', role: 'MASTER' } }),
  ).rejects.toMatchObject({ code: 'P2002' });
});
it('starts a master profile as PENDING and deletes it with the user', async () => {
  const u = await prisma.user.create({
    data: { phone: '+998901112233', passwordHash: 'x', fullName: 'Usta', role: 'MASTER', masterProfile: { create: {} } },
    include: { masterProfile: true },
  });
  expect(u.masterProfile?.status).toBe('PENDING');
  await prisma.user.delete({ where: { id: u.id } });
  expect(await prisma.masterProfile.count()).toBe(0);
});
```

- [ ] **4-qadam: Test yiqilishini ko'ring.** `pnpm --filter api test -- db` → FAIL (model yo'q).
- [ ] **5-qadam: Sxema, migratsiya, `PrismaService`, `setup-db.ts`, `resetDb` ni yozing.** Migratsiya: `pnpm --filter api exec prisma migrate dev --name init`. `setup-db.ts` `.env.test` ni yuklaydi va `prisma migrate deploy` ni ishga tushiradi. Migratsiya SQL'ida sxema nomi (`"public".`) qattiq yozilmasin — aks holda `test` sxemasiga qo'llanmaydi.
- [ ] **6-qadam: Test o'tishini ko'ring.** `pnpm --filter api test -- db` → PASS, 2 ta test.
- [ ] **7-qadam: Commit.** `git commit -m "Baza: User va MasterProfile"`

---

### Task 3: Ro'yxatdan o'tish, kirish, chiqish, `me`

**Fayllar:**
- Yaratiladi: `apps/api/src/auth/phone.ts`, `auth.dto.ts`, `auth.service.ts`, `auth.controller.ts`, `auth.guard.ts`, `current-user.decorator.ts`, `auth.module.ts`, `session-user.ts` (hammasi `apps/api/src/auth/` ichida)
- O'zgaradi: `apps/api/src/app.module.ts`, `apps/api/src/app.factory.ts`
- Test: `apps/api/test/phone.spec.ts`, `apps/api/test/auth.spec.ts`, `apps/api/test/throttle.spec.ts`

**Bog'lanishlar:**
- Oladi: `createApp()`, `PrismaService`, `resetDb()`.
- Beradi:
  - `normalizePhone(input: string): string | null` — natija har doim `+998` va 9 raqam.
  - `type SessionUser = { id: number; phone: string; fullName: string; role: Role; masterStatus: MasterStatus | null }`
  - `AuthGuard` (cookie'ni o'qiydi, JWT'ni tekshiradi, foydalanuvchini **har so'rovda bazadan** oladi, `req.user: SessionUser` qo'yadi) va `@CurrentUser()`.
  - Yo'llar: `POST /api/auth/register` `{phone, password, fullName, role: 'CUSTOMER' | 'MASTER'}` → 201 `{user: SessionUser}`; `POST /api/auth/login` `{phone, password}` → 200 `{user}`; `POST /api/auth/logout` → 204; `GET /api/auth/me` → 200 `{user}`.
  - Cookie: nomi `hs_session`, `httpOnly`, `sameSite: 'lax'`, `path: '/'`, `secure` faqat `NODE_ENV=production` da, muddati 7 kun. JWT ichida `{sub, role}`, muddati 7 kun.
  - Xato matnlari (aynan):

| Holat | Status | `code` | `message` |
|---|---|---|---|
| Telefon noto'g'ri | 400 | `PHONE_INVALID` | `Telefon raqam noto'g'ri. Namuna: +998 90 123 45 67` |
| Ism 2 belgidan kam yoki 80 dan ko'p | 400 | `NAME_INVALID` | `Ismingizni kiriting` |
| Parol 8 belgidan kam | 400 | `PASSWORD_SHORT` | `Parol kamida 8 ta belgidan iborat bo'lsin` |
| Parol 72 baytdan uzun | 400 | `PASSWORD_LONG` | `Parol juda uzun` |
| Rol `ADMIN` yoki noma'lum | 400 | `ROLE_INVALID` | `Rol noto'g'ri` |
| Raqam band | 409 | `PHONE_TAKEN` | `Bu raqam ro'yxatdan o'tgan` |
| Telefon yoki parol xato | 401 | `BAD_CREDENTIALS` | `Telefon yoki parol noto'g'ri` |
| Sessiya yo'q yoki eskirgan | 401 | `UNAUTHENTICATED` | `Avval tizimga kiring` |
| Urinish ko'p | 429 | `TOO_MANY_ATTEMPTS` | `Juda ko'p urinish. Bir daqiqadan keyin qayta urinib ko'ring` |

Testlarda xato javobi `toMatchObject({ message })` bilan, shu jadvaldagi `code` esa har holat uchun kamida bir marta `toMatchObject({ code })` bilan tekshiriladi.

- [ ] **1-qadam: `normalizePhone` uchun yiqiladigan testni yozing.**

```ts
it.each([
  ['+998901234567', '+998901234567'],
  ['998901234567', '+998901234567'],
  ['90 123 45 67', '+998901234567'],
  ['(90) 123-45-67', '+998901234567'],
  ['  +998 90 123 45 67 ', '+998901234567'],
])('normalizes %s', (input, expected) => expect(normalizePhone(input)).toBe(expected));

it.each(['', 'abc', '90123456', '8901234567', '+7 901 234 56 78', '+9989012345678', '+998 90 123 45 6a'])(
  'rejects %s', (input) => expect(normalizePhone(input)).toBeNull(),
);
```

- [ ] **2-qadam: Yiqilishini ko'ring, `normalizePhone` ni yozing, o'tishini ko'ring.** `pnpm --filter api test -- phone` → avval FAIL, keyin PASS (12 ta holat). Harf uchrasa `null` (raqam bo'lmagan belgilardan faqat bo'shliq, `+`, `-`, `(`, `)` ruxsat).
- [ ] **3-qadam: Kirish uchun yiqiladigan testlarni yozing** (`auth.spec.ts`, har testdan oldin `resetDb`; `agent = request.agent(server)` cookie'ni saqlaydi):

```ts
const valid = { phone: '90 123 45 67', password: 'parol12345', fullName: 'Ali Valiyev', role: 'CUSTOMER' };

it('registers a customer and opens a session', async () => {
  const res = await agent.post('/api/auth/register').send(valid);
  expect(res.status).toBe(201);
  expect(res.body.user).toEqual({ id: 1, phone: '+998901234567', fullName: 'Ali Valiyev', role: 'CUSTOMER', masterStatus: null });
  expect(res.headers['set-cookie'][0]).toMatch(/^hs_session=.+; .*HttpOnly.*SameSite=Lax/i);
  expect((await agent.get('/api/auth/me')).body.user.phone).toBe('+998901234567');
});
it('registers a master as PENDING', async () => {
  const res = await agent.post('/api/auth/register').send({ ...valid, role: 'MASTER' });
  expect(res.body.user.masterStatus).toBe('PENDING');
});
it('never stores or returns the password', async () => {
  const res = await agent.post('/api/auth/register').send(valid);
  expect(JSON.stringify(res.body)).not.toMatch(/parol12345|passwordHash/);
  const row = await prisma.user.findFirstOrThrow();
  expect(row.passwordHash).not.toContain('parol12345');
});
it.each([
  [{ phone: '+7 901 234 56 78' }, "Telefon raqam noto'g'ri. Namuna: +998 90 123 45 67"],
  [{ fullName: ' ' }, 'Ismingizni kiriting'],
  [{ password: '1234567' }, "Parol kamida 8 ta belgidan iborat bo'lsin"],
  [{ password: 'я'.repeat(37) }, 'Parol juda uzun'],
  [{ role: 'ADMIN' }, "Rol noto'g'ri"],
])('rejects %j', async (patch, message) => {
  const res = await agent.post('/api/auth/register').send({ ...valid, ...patch });
  expect(res.status).toBe(400);
  expect(res.body).toMatchObject({ message });
  expect(await prisma.user.count()).toBe(0);
});
it('rejects a phone that is already registered, in any spelling', async () => {
  await agent.post('/api/auth/register').send(valid);
  const res = await request(server).post('/api/auth/register').send({ ...valid, phone: '+998901234567' });
  expect(res.status).toBe(409);
  expect(res.body).toMatchObject({ message: "Bu raqam ro'yxatdan o'tgan" });
  expect(await prisma.user.count()).toBe(1);
});
it('logs in with the right password and gives one message for every wrong pair', async () => {
  await request(server).post('/api/auth/register').send(valid);
  expect((await agent.post('/api/auth/login').send({ phone: '998901234567', password: 'parol12345' })).status).toBe(200);
  for (const body of [{ phone: '90 123 45 67', password: 'xato-parol' }, { phone: '90 999 99 99', password: 'parol12345' }]) {
    const res = await request(server).post('/api/auth/login').send(body);
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ message: "Telefon yoki parol noto'g'ri" });
  }
});
it('closes the session on logout and when the user is deleted', async () => {
  await agent.post('/api/auth/register').send(valid);
  expect((await agent.post('/api/auth/logout')).status).toBe(204);
  expect((await agent.get('/api/auth/me')).body).toMatchObject({ message: 'Avval tizimga kiring' });
  await agent.post('/api/auth/login').send({ phone: valid.phone, password: valid.password });
  await prisma.user.deleteMany();
  expect((await agent.get('/api/auth/me')).status).toBe(401);
});
it('shows a changed master status on the next request', async () => {
  await agent.post('/api/auth/register').send({ ...valid, role: 'MASTER' });
  await prisma.masterProfile.updateMany({ data: { status: 'APPROVED' } });
  expect((await agent.get('/api/auth/me')).body.user.masterStatus).toBe('APPROVED');
});
```

`throttle.spec.ts` (`THROTTLE_LIMIT=5` bilan alohida ilova): bir manzildan 6-`POST /api/auth/login` → 429 va `{ message: 'Juda ko\'p urinish. Bir daqiqadan keyin qayta urinib ko\'ring' }`; `GET /api/health` cheklanmaydi.

- [ ] **4-qadam: Yiqilishini ko'ring.** `pnpm --filter api test -- auth throttle` → FAIL (yo'llar yo'q).
- [ ] **5-qadam: `auth` modulini yozing.** zod bilan tekshiruv (`auth.dto.ts`); parol uzunligi `Buffer.byteLength(password, 'utf8') > 72` bilan; bcryptjs, narx `BCRYPT_COST`. Kirishda foydalanuvchi topilmasa ham soxta xesh bilan `compare` bajariladi (javob vaqti raqam bor-yo'qligini bildirmasin). `JWT_SECRET` yo'q yoki 32 belgidan qisqa bo'lsa ilova ishga tushmaydi. `@nestjs/throttler`: faqat `register` va `login`, daqiqasiga `THROTTLE_LIMIT`.
- [ ] **6-qadam: O'tishini ko'ring.** `pnpm --filter api test` → hammasi PASS.
- [ ] **7-qadam: Commit.** `git commit -m "Kirish: ro'yxatdan o'tish, login, logout, me"`

---

### Task 4: Rol tekshiruvi, admin ko'rinishi, admin yaratish

**Fayllar:**
- Yaratiladi: `apps/api/src/auth/roles.decorator.ts`, `apps/api/src/auth/roles.guard.ts`
- Yaratiladi: `apps/api/src/admin/admin.controller.ts`, `apps/api/src/admin/admin.module.ts`
- Yaratiladi: `apps/api/src/admin/ensure-admin.ts`, `apps/api/prisma/seed-admin.ts`
- O'zgaradi: `apps/api/package.json` (skript `seed:admin`), `apps/api/src/app.module.ts`
- Test: `apps/api/test/admin.spec.ts`

**Bog'lanishlar:**
- Oladi: `AuthGuard`, `SessionUser`, `@CurrentUser()`.
- Beradi: `@Roles(...roles: Role[])`, `RolesGuard` (rol mos kelmasa 403 `{ code: 'FORBIDDEN', message: "Bu sahifaga ruxsatingiz yo'q" }`); `GET /api/admin/overview` (faqat `ADMIN`) → `{ customers: number; masters: number; pendingMasters: number }`; `ensureAdmin(prisma, input: { phone: string; password: string; fullName: string }): Promise<'created' | 'exists'>`.

- [ ] **1-qadam: Yiqiladigan testni yozing.**

```ts
const validCustomer = { phone: '+998901234567', password: 'parol12345', fullName: 'Ali Valiyev', role: 'CUSTOMER' };
const validMaster = { phone: '+998901112233', password: 'parol12345', fullName: 'Jasur Karimov', role: 'MASTER' };
const secondMaster = { phone: '+998903334455', password: 'parol12345', fullName: 'Bobur Aliyev', role: 'MASTER' };
const admin = { phone: '+998907770000', password: 'admin-parol-1', fullName: 'Admin' };

it('refuses anonymous and non-admin callers', async () => {
  expect((await request(server).get('/api/admin/overview')).status).toBe(401);
  const customer = request.agent(server);
  await customer.post('/api/auth/register').send(validCustomer);
  const res = await customer.get('/api/admin/overview');
  expect(res.status).toBe(403);
  expect(res.body).toMatchObject({ message: "Bu sahifaga ruxsatingiz yo'q" });
});
it('counts customers, masters and pending masters for the admin', async () => {
  await request(server).post('/api/auth/register').send(validCustomer);
  await request(server).post('/api/auth/register').send(validMaster);
  await request(server).post('/api/auth/register').send(secondMaster);
  await prisma.masterProfile.updateMany({ where: { user: { phone: secondMaster.phone } }, data: { status: 'APPROVED' } });
  await ensureAdmin(prisma, admin);
  const agent = request.agent(server);
  await agent.post('/api/auth/login').send({ phone: admin.phone, password: admin.password });
  expect((await agent.get('/api/admin/overview')).body).toEqual({ customers: 1, masters: 2, pendingMasters: 1 });
});
it('creates the admin once and never promotes an existing account', async () => {
  expect(await ensureAdmin(prisma, admin)).toBe('created');
  expect(await ensureAdmin(prisma, admin)).toBe('exists');
  expect(await prisma.user.count({ where: { role: 'ADMIN' } })).toBe(1);
  await request(server).post('/api/auth/register').send(validCustomer);
  await expect(ensureAdmin(prisma, { ...admin, phone: validCustomer.phone })).rejects.toThrow('Bu raqam boshqa hisobga tegishli');
  expect((await prisma.user.findUniqueOrThrow({ where: { phone: '+998901234567' } })).role).toBe('CUSTOMER');
});
```

- [ ] **2-qadam: Yiqilishini ko'ring.** `pnpm --filter api test -- admin` → FAIL.
- [ ] **3-qadam: Qo'riqchi, nazoratchi va `ensureAdmin` ni yozing.** `ensureAdmin` telefonni `normalizePhone` dan o'tkazadi; `'exists'` holatida parolni o'zgartirmaydi. `seed-admin.ts` `ADMIN_PHONE`, `ADMIN_PASSWORD`, `ADMIN_NAME` ni o'qiydi, biri bo'sh bo'lsa xato bilan to'xtaydi.
- [ ] **4-qadam: O'tishini ko'ring.** `pnpm --filter api test` → hammasi PASS.
- [ ] **5-qadam: Commit.** `git commit -m "Rollar, admin ko'rinishi, admin yaratish"`

---

### Task 5: Sayt asosi, kirish va ro'yxatdan o'tish sahifalari

**Fayllar:**
- Yaratiladi: `apps/web/package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.setup.ts`, `index.html`
- Yaratiladi: `apps/web/src/main.tsx`, `src/app.css`, `src/api/client.ts`, `src/auth/hooks.ts`, `src/auth/types.ts`, `src/i18n/uz.ts`, `src/i18n/index.ts`
- Yaratiladi: `apps/web/src/components/Logo.tsx`, `Button.tsx`, `Field.tsx`, `FormError.tsx`
- Yaratiladi: `apps/web/src/pages/Login.tsx`, `src/pages/Register.tsx`
- Test: `apps/web/src/pages/Login.test.tsx`, `apps/web/src/pages/Register.test.tsx`

**Bog'lanishlar:**
- Oladi: 3-vazifadagi yo'llar va xato shakli.
- Beradi:
  - `api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T>` — `/api` + `path`, `credentials: 'same-origin'`; xatoda `ApiError { status: number; code: string; message: string }` otadi; tarmoq uzilsa `ApiError(0, 'NETWORK', "Internet yo'q. Ulanib, qayta urinib ko'ring")`; 204 da `undefined`.
  - `uz` lug'ati (`src/i18n/uz.ts`, `as const` obyekt, bo'limlar: `common`, `login`, `register`, `customer`, `master`, `admin`, `notFound`, `errors`) va `t` (`src/i18n/index.ts` hozircha `export const t = uz`). Sahifalar matnni `t.login.title` ko'rinishida oladi. `type Dictionary = typeof uz` — keyingi tillar shu turga mos yoziladi.
  - `type Role = 'CUSTOMER' | 'MASTER' | 'ADMIN'`, `type SessionUser` (3-vazifadagi bilan bir xil maydonlar).
  - `useMe(): UseQueryResult<SessionUser | null>` (401 → `null`, kalit `['me']`), `useLogin()`, `useRegister()`, `useLogout()` — muvaffaqiyatda `['me']` ni yangilaydi.
  - `<Logo size?: number />` (`dizayn/logo/logo-belgi.svg` dagi chizma aynan), `<Button variant: 'primary' | 'outline'>` (primary: sariq fon, to'q matn; balandligi 48 px), `<Field label type name autoComplete hint?>`, `<FormError message?>` (`role="alert"`).
  - Tailwind tokenlari `app.css` da `@theme` ichida: `--color-brand: #1A56FF`, `--color-accent: #FFD60A`, `--color-ink: #0B1B3F`, `--color-ground: #F2F6FF`, `--color-line: #D6E0F5`, `--color-muted: #52628A`, `--color-ok: #17754A`, `--font-display: 'Space Grotesk Variable'`, `--font-sans: 'Inter Variable'`.
  - Vite: port `5190`, `/api` → `http://localhost:4020` proksi.

Sahifa matnlari (aynan):

| Sahifa | Matnlar |
|---|---|
| Kirish (`/kirish`) | Sarlavha `Kirish`; maydonlar `Telefon raqam` (`type="tel"`, `autoComplete="tel"`, namuna `+998 90 123 45 67`), `Parol` (`autoComplete="current-password"`); tugma `Kirish`; havola `Ro'yxatdan o'tish` |
| Ro'yxatdan o'tish (`/royxatdan-otish`) | Sarlavha `Ro'yxatdan o'tish`; tanlov `Men mijozman` (standart) / `Men ustaman`; maydonlar `Ism va familiya` (`autoComplete="name"`), `Telefon raqam`, `Parol` (`autoComplete="new-password"`, izoh `Kamida 8 ta belgi`); tugma `Ro'yxatdan o'tish`; havola `Hisobim bor, kirish` |

- [ ] **1-qadam: Yiqiladigan testlarni yozing** (vitest, jsdom, `fetch` soxtalashtiriladi):

```tsx
it('sends the typed phone and password and shows the server message on failure', async () => {
  fetchMock.mockResolvedValueOnce(json(401, { message: "Telefon yoki parol noto'g'ri" }));
  renderPage(<Login />);
  await user.type(screen.getByLabelText('Telefon raqam'), '90 123 45 67');
  await user.type(screen.getByLabelText('Parol'), 'xato-parol');
  await user.click(screen.getByRole('button', { name: 'Kirish' }));
  expect(fetchMock).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({
    method: 'POST', body: JSON.stringify({ phone: '90 123 45 67', password: 'xato-parol' }),
  }));
  expect(await screen.findByRole('alert')).toHaveTextContent("Telefon yoki parol noto'g'ri");
});
it('keeps the button disabled while the request is running', async () => {
  fetchMock.mockReturnValueOnce(new Promise(() => {}));
  renderPage(<Login />);
  await fillAndSubmit();
  expect(screen.getByRole('button', { name: 'Kirish' })).toBeDisabled();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
it('says the internet is down when the request cannot be sent', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  renderPage(<Login />);
  await fillAndSubmit();
  expect(await screen.findByRole('alert')).toHaveTextContent("Internet yo'q. Ulanib, qayta urinib ko'ring");
});
```

`Register.test.tsx`: `Men ustaman` tanlansa so'rovda `role: 'MASTER'` ketadi, tanlanmasa `'CUSTOMER'`; 409 javobida `Bu raqam ro'yxatdan o'tgan` `role="alert"` da chiqadi.

- [ ] **2-qadam: Yiqilishini ko'ring.** `pnpm --filter web test` → FAIL (sahifalar yo'q).
- [ ] **3-qadam: Sayt asosi, tarkibiy qismlar va ikki sahifani yozing.** Ko'rinish `dizayn/brend.html` va `dizayn/bosh-sahifa.html` dagidek: och ko'k fon, oq karta (chiziq `#D6E0F5`, burchak 20 px), tepada logo va `Home Service` yozuvi. Har maydonda ko'rinadigan `<label>`; xato matni maydon ostida.
- [ ] **4-qadam: O'tishini ko'ring.** `pnpm --filter web test` → PASS; `pnpm typecheck` → 0 xato.
- [ ] **5-qadam: Commit.** `git commit -m "Sayt asosi, kirish va ro'yxatdan o'tish"`

---

### Task 6: Rol bo'yicha yo'llar va uch bosh sahifa

**Fayllar:**
- Yaratiladi: `apps/web/src/auth/RequireRole.tsx`, `src/auth/home-path.ts`, `src/routes.tsx`
- Yaratiladi: `apps/web/src/components/AppHeader.tsx`
- Yaratiladi: `apps/web/src/pages/CustomerHome.tsx`, `MasterHome.tsx`, `AdminHome.tsx`, `NotFound.tsx`
- Yaratiladi: `docs/ishga-tushirish.md`
- O'zgaradi: `apps/web/src/main.tsx`, `README.md`
- Test: `apps/web/src/auth/routing.test.tsx`

**Bog'lanishlar:**
- Oladi: `useMe`, `useLogout`, `api`, `Logo`, `Button`, `SessionUser`, `Role`; `GET /api/admin/overview`.
- Beradi: `homePathFor(role: Role): '/mijoz' | '/usta' | '/admin'`; `<RequireRole role={Role}>`; yo'llar: `/` (rolga qarab yo'naltiradi, kirmagan bo'lsa `/kirish`), `/kirish`, `/royxatdan-otish` (kirgan odam o'z bosh sahifasiga yo'naltiriladi), `/mijoz`, `/usta`, `/admin`, qolgani `NotFound`.

Sahifa matnlari (aynan):

| Sahifa | Matnlar |
|---|---|
| Umumiy sarlavha | Logo, `Home Service`, tugma `Chiqish` |
| Mijoz (`/mijoz`) | `Assalomu alaykum, {ism}`; sarlavha `Qanday yordam kerak?`; ko'k karta: `Elektrda muammo bormi?`, `Muammoni yozing, rasmini yuboring. Tasdiqlangan ustani biz belgilaymiz.`; tugma `Usta chaqirish` o'chiq holatda, ostida `Buyurtma berish tez orada ishga tushadi` |
| Usta (`/usta`) | `PENDING`: `Hujjatlaringiz tekshirilmoqda. Admin tasdiqlagach, buyurtma ola boshlaysiz.` · `APPROVED`: `Siz tasdiqlangansiz. Buyurtmalar shu yerda ko'rinadi.` · `REJECTED`: `Arizangiz rad etildi. Admin bilan bog'laning.` |
| Admin (`/admin`) | Uch son: `Mijozlar`, `Ustalar`, `Tasdiq kutayotgan ustalar`; yuklanayotganda `Yuklanmoqda…`; xatoda server `message` i va tugma `Qayta urinish` |
| Topilmadi | `Sahifa topilmadi`, havola `Bosh sahifaga` |

- [ ] **1-qadam: Yiqiladigan testni yozing.**

```tsx
it.each([['CUSTOMER', '/mijoz'], ['MASTER', '/usta'], ['ADMIN', '/admin']] as const)(
  'homePathFor(%s) is %s', (role, path) => expect(homePathFor(role)).toBe(path),
);
it('sends an anonymous visitor to the login page', async () => {
  mockMe(null);
  renderAt('/admin');
  expect(await screen.findByRole('heading', { name: 'Kirish' })).toBeInTheDocument();
});
it("sends a customer who opens /admin to the customer's own home", async () => {
  mockMe({ id: 1, phone: '+998901234567', fullName: 'Ali Valiyev', role: 'CUSTOMER', masterStatus: null });
  renderAt('/admin');
  expect(await screen.findByText('Assalomu alaykum, Ali Valiyev')).toBeInTheDocument();
  expect(screen.queryByText('Tasdiq kutayotgan ustalar')).not.toBeInTheDocument();
});
it('shows the pending notice to a master who is not approved yet', async () => {
  mockMe({ id: 2, phone: '+998901112233', fullName: 'Usta', role: 'MASTER', masterStatus: 'PENDING' });
  renderAt('/');
  expect(await screen.findByText(/Hujjatlaringiz tekshirilmoqda/)).toBeInTheDocument();
});
it('returns to the login page after logout', async () => {
  mockMe({ id: 1, phone: '+998901234567', fullName: 'Ali Valiyev', role: 'CUSTOMER', masterStatus: null });
  renderAt('/mijoz');
  mockLogoutThenAnonymous();
  await user.click(await screen.findByRole('button', { name: 'Chiqish' }));
  expect(await screen.findByRole('heading', { name: 'Kirish' })).toBeInTheDocument();
});
```

- [ ] **2-qadam: Yiqilishini ko'ring.** `pnpm --filter web test -- routing` → FAIL.
- [ ] **3-qadam: Yo'llar, `RequireRole`, sarlavha va to'rt sahifani yozing.** `useMe` yuklanayotganda `RequireRole` hech qayerga yo'naltirmaydi (`Yuklanmoqda…`), aks holda kirgan odam bir lahza kirish sahifasini ko'radi.
- [ ] **4-qadam: O'tishini ko'ring.** `pnpm test` → API va sayt testlarining hammasi PASS; `pnpm typecheck` → 0 xato.
- [ ] **5-qadam: `docs/ishga-tushirish.md` ni yozing.** Ichida: loyihaning o'z Postgres nusxasi (`D:\home-service-db`, port 5433) va `pnpm db:start` / `db:stop` / `db:status`, `pnpm install`, `.env` ni to'ldirish, `prisma migrate deploy`, `pnpm --filter api seed:admin`, `pnpm dev:api`, `pnpm dev:web`, manzillar (`http://localhost:5190`, `http://localhost:4020/api/health`), testni ishga tushirish. Parol va kalit qiymatlari yozilmaydi. `README.md` jadvaliga shu fayl va `apps/` qo'shiladi.
- [ ] **6-qadam: Brauzerda qo'lda tekshiring** (`pnpm dev:api` va `pnpm dev:web` ishlab turganda, 390 px kenglikda): mijoz ro'yxatdan o'tadi → `/mijoz`; chiqadi; usta ro'yxatdan o'tadi → `/usta` da «tekshirilmoqda»; `seed:admin` dan keyin admin kiradi → `/admin` da `Mijozlar 1`, `Ustalar 1`, `Tasdiq kutayotgan ustalar 1`; mijoz bo'lib kirib `/admin` ochilsa `/mijoz` ga qaytadi; noto'g'ri parol bilan xato matni chiqadi. Har natijani hisobotda yozing.
- [ ] **7-qadam: Commit.** `git commit -m "Rol bo'yicha yo'llar va bosh sahifalar"`

---

## Keyingi rejalar

Har bosqichga alohida reja yoziladi (loyiha hujjati, 9-bo'lim): 1 — mijoz buyurtmasi, 2 — admin paneli, 3 — usta paneli, 4 — yakunlash va hisob-kitob, 5 — sinov va serverga chiqarish.
