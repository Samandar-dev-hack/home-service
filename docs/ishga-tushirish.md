# Ishga tushirish

Loyihani o'z kompyuteringizda ishga tushirish tartibi (Windows, Node 26, pnpm 9.15.0).

## Baza

Loyihaning o'z PostgreSQL nusxasi bor: `D:\home-service-db`, port `5433`. Tokzor loyihasining `5432` dagi bazasiga ulanilmaydi.

| Buyruq | Nima qiladi |
|---|---|
| `pnpm db:start` | Bazani ishga tushiradi (allaqachon ishlayotgan bo'lsa, tegmaydi) |
| `pnpm db:stop` | Bazani to'xtatadi |
| `pnpm db:status` | Baza ishlayotganini ko'rsatadi |

`pnpm dev:api` o'zi ham avval `pnpm db:start` ni ishga tushiradi.

## Birinchi marta

1. Paketlarni o'rnating: `pnpm install`
2. `.env.example` faylidan nusxa olib, `apps/api/.env` faylini yarating va to'ldiring. Kalitlar: `DATABASE_URL`, `JWT_SECRET`, `PORT`, `BCRYPT_COST`, `THROTTLE_LIMIT`, `ADMIN_PHONE`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `GEO_THROTTLE_LIMIT`, `YANDEX_GEOCODER_KEY`. Qiymatlar
   git'ga tushmaydi.

   **Joylashuvdan manzil (Yandex).** `YANDEX_GEOCODER_KEY` bo'sh bo'lsa, tuman va ko'cha bepul OpenStreetMap orqali
   aniqlanadi. Yandex uchun: developer.tech.yandex.ru da o'z Yandex hisobingiz bilan kiring → «Подключить API» →
   «JavaScript API и HTTP Геокодер» → kalitni oling va `apps/api/.env` ga `YANDEX_GEOCODER_KEY=...` deb yozing, API ni
   qayta ishga tushiring. Kalitni hech kimga yubormang va git'ga qo'shmang. Bepul tarif kuniga cheklangan so'rov
   beradi; tijorat foydalanish uchun Yandex shartlari bo'yicha pullik litsenziya kerak bo'lishi mumkin.
3. Bazani ishga tushiring: `pnpm db:start`
4. Jadvallarni yarating: `pnpm --filter api exec prisma migrate deploy`
5. Adminni yarating (`ADMIN_PHONE`, `ADMIN_PASSWORD`, `ADMIN_NAME` qiymatlari `.env` dan olinadi): `pnpm --filter api seed:admin`.
   Admin `ADMIN_PHONE` va `ADMIN_PASSWORD` bilan kiradi. `ADMIN_PHONE` faqat `+998` raqami bo'lishi mumkin va boshqa
   hisobda bo'lmasligi kerak.

### JWT_SECRET yaratish

Kamida 32 belgi kerak. Tasodifiy qiymat:

```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

`apps/api/.env` va `apps/api/.env.test` uchun alohida qiymat oling. Qiymatlarni hech qayerga yozib qoldirmang va git'ga qo'shmang.

### Test muhiti

Testlar faqat bazaning `test` sxemasida ishlaydi. `apps/api/.env.test` faylini `.env.example` dan nusxa olib yarating va quyidagicha o'zgartiring:

- `DATABASE_URL` oxiriga `?schema=test` qo'shing (manzil asosiy `.env` dagi bilan bir xil, sxema `test`);
- `BCRYPT_COST=4` (testlar tezroq ishlaydi);
- `THROTTLE_LIMIT=1000` (testlar urinish chegarasiga tushmaydi);
- `JWT_SECRET` uchun o'zining alohida qiymati.

Bu fayl ham git'ga tushmaydi.

### Kirish

Kirish telefon raqam va parol bilan bo'ladi, tasdiqlash kodi yo'q: ro'yxatdan o'tishda rol, ism, telefon va parol
kiritiladi va hisob darhol ochiladi. Bitta raqam bilan faqat bitta hisob ochiladi (`+998 90 123 45 67`,
`90 123 45 67` va `998901234567` bir xil raqam hisoblanadi). Saytda parolni tiklash yo'q: uni admin tiklaydi (admin paneli
2-bosqichda). Kirish va ro'yxatdan o'tishga bitta manzildan daqiqasiga `THROTTLE_LIMIT` ta urinish beriladi.

`.env` o'zgargandan keyin API ni qayta ishga tushiring.

### Baza porti

Klasterning `5433` porti `D:\home-service-db\data\postgresql.conf` faylida belgilangan. `PG_PORT` o'zgaruvchisi faqat `pnpm db:*` skriptiga bazani qaysi portdan tekshirishni aytadi, portning o'zini o'zgartirmaydi.

## Har kuni

Ikkita alohida oynada:

- `pnpm dev:api`: API, `http://localhost:4020/api/health`
- `pnpm dev:web`: sayt, `http://localhost:5190`

Sayt `/api` so'rovlarini API ga o'zi yo'naltiradi.

## Telefonda ochish

1. Telefon va kompyuter bitta Wi-Fi'da bo'lsin (yoki kompyuter telefonning hotspotiga ulangan bo'lsin).
2. `pnpm dev:web` o'rniga `pnpm dev:telefon` ni ishga tushiring: sayt tarmoqqa ochiq bo'ladi va terminalda
   `Network: http://…:5190/` qatori chiqadi.
3. Telefonda shu `Network` manzilini oching. API alohida sozlanmaydi: sayt so'rovlarni kompyuterdagi API ga o'zi
   uzatadi.

Windows birinchi marta «Node.js ga ruxsat berilsinmi?» deb so'rasa, faqat o'zingizning tarmog'ingiz uchun ruxsat
bering. Tarmoq yoki kompyuter manzili o'zgarsa, terminaldagi yangi `Network` manzilini oching.

## Ustalar abonementi (kalit)

`SUBSCRIPTION_ENABLED=1` — abonement yoqiq: abonementi tugagan usta yangi buyurtmalarni ko'rmaydi, admin «+1 oy»
bosadi. Yozilmagan yoki `0` — o'chiq (2026-12-30 dan shunday): hamma tasdiqlangan usta ishlaydi, saytda abonement
ko'rinmaydi. O'zgartirgandan keyin server qayta ishga tushiriladi (`pm2 restart home-service-api`).

## Telegram bildirishnomalari

Bot mijozga (usta buyurtmani oldi, ishni tugatdi, ustadan chat xabari) va ustaga (tumani va bo'limiga yangi
buyurtma — faqat tasdiqlangan, abonementi faol usta; admin buyurtma belgiladi; mijoz bekor qildi; mijozdan chat
xabari) buyurtma havolasi bilan xabar yuboradi. `TELEGRAM_BOT_TOKEN` yoki `TELEGRAM_BOT_USERNAME` bo'sh bo'lsa
funksiya butunlay o'chiq: hech narsa yuborilmaydi, profil sahifasida «Telegramni ulash» bloki ko'rinmaydi.

### Bot ochish (Samandar, bir marta)

1. Telegramda @BotFather ni oching → `/newbot` → bot nomini (masalan «Home Service») va `bot` bilan tugaydigan
   foydalanuvchi nomini yozing.
2. BotFather bergan tokenni hech kimga yubormang va git'ga qo'shmang.
3. Webhook uchun tasodifiy maxfiy so'z oling (faqat `A-Z`, `a-z`, `0-9`, `_`, `-`):

   ```
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

### Serverdagi `.env`

Serverda API ning `.env` fayliga (PM2 ishlatadigan) quyidagilarni yozing va API ni qayta yoqing:

```
TELEGRAM_BOT_TOKEN=<BotFather bergan token>
TELEGRAM_BOT_USERNAME=<bot foydalanuvchi nomi, @ siz>
TELEGRAM_WEBHOOK_SECRET=<3-qadamdagi maxfiy so'z>
APP_URL=https://<sayt manzili>
PANEL_URL=https://<ustalar paneli manzili>
```

`APP_URL` — mijoz xabarlaridagi havolalar uchun (bo'sh bo'lsa `http://localhost:5190`). `PANEL_URL` — usta
xabarlaridagi havolalar uchun (bo'sh bo'lsa `APP_URL` ishlatiladi). Serverda `TELEGRAM_POLLING` yozilmaydi.

### Webhook'ni ulash (bir marta)

Serverda yoki o'z kompyuteringizda, qiymatlarni o'zingiznikiga almashtirib:

```
curl -X POST "https://api.telegram.org/bot<TOKEN>/setWebhook" \
  -d "url=https://<sayt manzili>/api/telegram/webhook" \
  -d "secret_token=<TELEGRAM_WEBHOOK_SECRET>" \
  -d "allowed_updates=[\"message\"]"
```

Javob `{"ok":true,...}` bo'lishi kerak. Tekshirish: `curl "https://api.telegram.org/bot<TOKEN>/getWebhookInfo"`.
Telegram har so'rovda `X-Telegram-Bot-Api-Secret-Token` sarlavhasini yuboradi; u `.env` dagi bilan mos kelmasa API
403 qaytaradi.

### Ulash qanday ishlaydi

Profil sahifasida «Telegramni ulash» → sayt 15 daqiqalik bir martalik havola (`https://t.me/<bot>?start=<kod>`)
ochadi → Telegramda «Start» → bot «Telegram ulandi» deydi, sahifani yangilasangiz «Telegram ulangan» chiqadi.
«Uzish» tugmasi yoki botga `/stop` xabarlarni o'chiradi. Foydalanuvchi botni bloklasa, ulanish o'zi uziladi.

### Lokal sinov

Lokal kompyuterga Telegram webhook yubora olmaydi, shuning uchun `getUpdates` rejimi bor. Ishlayotgan saytning
botini ishlatmang: sinov uchun @BotFather'da alohida bot oching (webhook ulangan botda `getUpdates` 409 xato beradi).
`apps/api/.env` ga:

```
TELEGRAM_BOT_TOKEN=<sinov boti tokeni>
TELEGRAM_BOT_USERNAME=<sinov boti nomi>
TELEGRAM_POLLING=1
```

API ni qayta ishga tushiring (`pnpm dev:api`), saytda profilga kirib «Telegramni ulash» ni bosing. Avtomatik
testlar Telegram'ga ulanmaydi: `fetch` almashtiriladi va bu sozlamalar faqat `test/telegram.spec.ts` ichida yoqiladi.

## Testlar

- Hammasi: `pnpm test`
- Faqat sayt: `pnpm --filter web test`
- Faqat API: `pnpm --filter api test`
- Tur tekshiruvi: `pnpm typecheck`
