# Buyurtma chati va Telegram bildirishnomalari

Sana: 2026-12-24. Samandar: gigexchange funksiyalarini «barini qil». Shu sahifadagi beshta funksiyadan:

| Funksiya | Qaror |
|---|---|
| Ichki chat | **Qilinadi** — buyurtma ichida mijoz va usta yozishadi |
| Bildirishnomalar | **Qilinadi** — Telegram bot orqali (O'zbekistonda hamma Telegramda; push iOS'da faqat o'rnatilgan PWA'da ishlaydi) |
| Shaxsni tasdiqlash | **Bor** — 2026-12-21 qarori: usta shaxsan uchrashib tekshiriladi, admin uchta belgi qo'yadi, mijozga «Shaxsan tekshirilgan». Pasport surati ataylab saqlanmaydi, yuklash qaytarilmaydi |
| Xavfsiz to'lov | **Qilinmaydi** — Payme/Click shartnomasi yo'q, to'lov tizimi 2026-12-24 da olib tashlangan |
| Ish e'lon qilish va narx takliflari | **Qilinmaydi** — hozirgi tartibga zid (usta buyurtmani oladi, narxni joyida aytadi) |

## 1. Buyurtma chati

- `OrderMessage { id, orderId → Order (cascade), senderId → User? (SetNull), text, createdAt }`,
  indeks `(orderId, id)`. Yangi migratsiya.
- Kim: buyurtma egasi (mijoz) va buyurtmaga hozir biriktirilgan usta. Usta almashsa, eski usta chatni ko'rmaydi.
  Admin buyurtma sahifasida faqat o'qiydi.
- Qachon yoziladi: usta biriktirilgan va buyurtma faol (`ASSIGNED`, `ACCEPTED`, `ON_THE_WAY`, `IN_PROGRESS`,
  `DONE_BY_MASTER`). Boshqa holatda chat
  faqat o'qiladi (`open: false`). Matn 1–1000 belgi (bo'sh joy kesiladi), xato `MESSAGE_INVALID` (400), yopiq
  chatga yozish `CHAT_CLOSED` (409).
- API: `GET|POST /api/orders/:id/messages` (mijoz), `GET|POST /api/master/orders/:id/messages` (usta),
  `GET /api/admin/orders/:id/messages` (admin). Javob:
  `{ messages: [{ id, from: 'customer' | 'master', mine, text, createdAt }], open }`.
- Web: `components/OrderChat.tsx` — mijoz holat sahifasida, usta buyurtma sahifasida, admin buyurtma sahifasida
  (yozish maydonisiz). Ochiq chat 10 soniyada yangilanadi. Matnlar `chat.*` 6 tilda.

## 2. Telegram bildirishnomalari

- Muhit: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET`. Token bo'lmasa funksiya
  o'chiq: hech narsa yuborilmaydi, saytda «Telegramni ulash» ko'rinmaydi. Lokal sinov uchun `TELEGRAM_POLLING=1`
  (webhook o'rniga `getUpdates`).
- Ulash: profil sahifasida «Telegramni ulash» → server bir martalik kod (15 daqiqa) yaratadi →
  `https://t.me/<bot>?start=<kod>`. Bot `/start <kod>` ni oladi, `User.telegramChatId` yoziladi, bot «Ulandi»
  deydi. «Uzish» tugmasi bor. Bot `/stop` ham uzadi.
- Webhook: `POST /api/telegram/webhook`, `X-Telegram-Bot-Api-Secret-Token` sarlavhasi tekshiriladi.
- Yuborish fon rejimida: Telegram xatosi so'rovni buzmaydi, faqat jurnalga yoziladi.
- Xabarlar (o'zbekcha, buyurtma havolasi bilan):
  - mijozga: usta buyurtmani oldi; usta ishni tugatdi (tasdiqlang); ustadan yangi chat xabari;
  - ustaga: tumani va bo'limiga yangi buyurtma (faqat abonementi faol, tasdiqlangan usta); admin buyurtma
    belgiladi; mijoz buyurtmani bekor qildi; mijozdan yangi chat xabari.
- Serverga chiqarish: Samandar @BotFather'da bot ochadi, token va nomini serverdagi `.env` ga yozadi, so'ng
  `setWebhook` bir marta chaqiriladi (`docs/ishga-tushirish.md`).
