# Home Service — hozirgi holat

> **Har sessiya shu fayldan boshlanadi.** Kodni boshidan o'qish shart emas: bu yerda nima bor, qayerda va keyin nima
> qilinishi yozilgan. Har tugagan ishdan keyin shu fayl yangilanadi va `sessiyalar.md` ga qator qo'shiladi.
> Oxirgi yangilanish: **2026-12-31** (parolni Telegram bot orqali tiklash).

## Qisqacha

Uyga elektrik va santexnik chaqirish xizmati. Hozir: Toshkent, oddiy mijoz, 6 til. Telefonda sayt mobil ilova
ko'rinishida, kompyuterda (≥ 1024 px) to'liq veb-sayt (2026-12-23). GitHub: `Samandar-dev-hack/home-service`, tarmoq `main`, har tugagan
ish push qilinadi. **MVP internetda** (2026-12-20): https://homeservice.93-127-160-253.sslip.io — Samandarning
Virtarix VPS'i, nginx + PM2 (`home-service-api`, faqat `127.0.0.1:4020`), sayt `/var/www/home-service`, rasmlar
`/var/lib/home-service/uploads`, baza `home_service` (PostgreSQL 16). Yangilash: serverda
`bash /root/home-service-update.sh` (git pull, build, migratsiya, qayta yoqish). Zaxira har kecha 01:10 —
`/root/backups/home-service` (14 kun). **Avtomatik yangilash** (2026-12-21, Samandar so'rovi): har kuni Toshkent
vaqti 03:00 da umumiy `project-update@home-service.timer` (server-deploy skill, `/etc/project-update/home-service.conf`,
build `/root/home-service-build.sh`): GitHub `main` da yangi commit bo'lsa zaxira oladi, yangilaydi, `/api/health`
ni tekshiradi; ishlamasa eski commitga qaytaradi. Jurnal: `/var/log/project-update/home-service.log`. Qo'lda:
`systemctl start project-update@home-service.service` yoki `bash /root/home-service-update.sh`. Ya'ni `main` ga push qilingan narsa ertasi kuni tongda serverda.

**Ustalar paneli** (2026-12-21): https://panel.homeservice.93-127-160-253.sslip.io — o'sha sayt buildi, manzil `panel.`
bilan boshlansa panel rejimi. nginx `home-service-panel` bloki (o'sha `/var/www/home-service` va `127.0.0.1:4020`),
cookie alohida. Lokal: `http://panel.localhost:5190`. **Panel endi faqat ustalar uchun** (2026-12-24): admin
`panel.` manzilida kirsa, o'sha sahifaning asosiy saytdagi manziliga o'tkaziladi (`panel/AdminToApp.tsx`).

## Hujjatlar

| Fayl | Nima uchun |
|---|---|
| `docs/holat.md` | Shu fayl: hozirgi holat va keyingi qadam |
| `docs/sessiyalar.md` | Har sessiyada nima qilingani (qisqa) |
| `docs/loyiha-rejasi.md` | Mahsulot qarorlari va qoidalari |
| `docs/yol-xaritasi.md` | Bosqichlar, ekranlar ro'yxati, ✅/⬜ belgilar, muddat |
| `docs/rejalar/` | Har ishning aniq rejasi; `*-natija.md` — qoldirilgan izohlar |
| `docs/ishga-tushirish.md` | Kompyuterda ishga tushirish, `.env` kalitlari, testlar |
| `docs/instagram-reja.md` | Instagram: har kuni bajarilgan ish Reel'i — tuzilishi, suratga olish, kunlik tartib, hafta ritmi |

## Kod xaritasi

**Server — `apps/api` (NestJS 11, Prisma 6, PostgreSQL)**

| Joy | Nima |
|---|---|
| `src/main.ts`, `src/app.factory.ts` | `.env` ni o'qish, `createApp()`: `/api` prefiks, cookie, xato filtri |
| `src/error.filter.ts`, `src/common/http-errors.ts`, `src/body-parse-error.ts` | Hamma xato `{code, message}` (o'zbekcha) |
| `src/auth/` | Ro'yxatdan o'tish (faqat mijoz) va kirish (telefon + parol), parolni o'zgartirish, parolni tiklash (`password-reset.ts` — 15 daqiqalik bir martalik havola, bazada faqat sha256; `POST /api/auth/reset-password`), `mustChangePassword` (parol o'zgarmaguncha `PASSWORD_CHANGE_REQUIRED`), to'xtatilgan ustaga `ACCOUNT_SUSPENDED`, chiqish, `me`, `AuthGuard` (`sessionVersion`), `RolesGuard`, throttle, xato jadvali `auth.errors.ts`, `phone.ts` |
| `src/admin/` | `GET /api/admin/overview` (buyurtmalar va 15 daqiqadan ko'p kutayotganlar soni bilan), `ensureAdmin` |
| `src/admin/admin-orders.service.ts` | Admin buyurtmalari: ro'yxat (kutayotganlar tepada), tafsilot, mos ustalar, ustaga belgilash (`ASSIGNED`), bekor qilish |
| `src/master/subscription.ts`, `src/admin/admin-payments.service.ts` | Abonement: faolmi, necha kun qoldi, «+1 oy» muddati; admin abonement to'lovlari ro'yxati va oy jami |
| `src/admin/admin-services.service.ts`, `admin-users.service.ts` | Xizmat narxlarini o'zgartirish; foydalanuvchi qidirish va yangi parol berish |
| `src/catalog/` | `GET /api/catalog` (xizmatlar va narxlar bazadan), `GET /api/districts` (Toshkentning 12 tumani) |
| `src/addresses/` | Mijoz manzillari: ro'yxat, qo'shish, o'chirish (ko'pi bilan 10) |
| `src/orders/` | Buyurtma: yaratish (narxni server hisoblaydi, `clientKey` — ikki marta yaratilmaydi), ro'yxat, ko'rish, bekor qilish, rasmlar (`photo-body.ts` — `express.raw`, 5 MB, JPG/PNG/WEBP), xato jadvali `order.errors.ts` |
| `src/geo/` | `GET /api/geo/reverse` — joylashuvdan tuman va ko'cha (`.env` da `YANDEX_GEOCODER_KEY` bo'lsa Yandex, bo'lmasa OpenStreetMap Nominatim, server orqali; soniyasiga 1 so'rov, navbat ≤ 5, kesh, foydalanuvchiga daqiqasiga 20) |
| `src/master/` | Usta: ariza (bo'lim, tumanlar, hujjat rasmlari), yangi buyurtmalar (masofa, manzilsiz), olish (atomar, ≤ 3 faol), yo'lga chiqdim/boshladim/tugatdim, voz kechish (204), xato jadvali `master.errors.ts` |
| `src/admin/admin-masters.service.ts` | Ustalar: ro'yxat (holat, qidiruv), ro'yxatga olish (parol bir marta), bo'lim/ism o'zgartirish, tasdiqlash (tekshiruv belgilari), rad etish, to'xtatish (sabab, sessiya bekor, faol buyurtmalar `NEW` ga), qayta yoqish |
| `src/common/parse.ts` | `parseId`, `isText` (NUL belgisi rad etiladi) va boshqa yordamchilar |
| `src/prisma/`, `prisma/schema.prisma`, `prisma/migrations/` | Baza; qo'llangan migratsiyalar tahrirlanmaydi |
| `prisma/seed-admin.ts` | `pnpm --filter api seed:admin` — adminni `.env` dan yaratadi |
| `test/` | Jest testlari, faqat `test` sxemasida |

**Sayt — `apps/web` (React 19, Vite 7, Tailwind 4, TanStack Query 5)**

| Joy | Nima |
|---|---|
| `src/main.tsx`, `src/routes.tsx`, `src/AppProviders.tsx` | Kirish nuqtasi, yo'llar, til va tema provayderlari |
| `src/areas/{customer,master,admin}.ts` | Rol bo'yicha sahifalar alohida yuklanadi (lazy); kirish, ro'yxat, salom asosiy faylda |
| `src/components/PageTitle.tsx`, `RouteFocus.tsx` | Har sahifaning tarjima qilingan `<title>` i; sahifa almashganda fokus `h1` ga |
| `src/components/SiteHeader.tsx`, `SiteFooter.tsx`, `src/site/nav.ts` | Kompyuter (≥ 1024 px) sayt menyusi (rolga qarab bandlar, `GuestSiteHeader` — so'rovsiz) va footer; `Screen` ularni `hidden lg:block` ichida qo'yadi, telefon sarlavhasi va pastki menyu `lg:hidden` |
| `src/components/DesktopHome.tsx`, `ServiceSearch.tsx` | Kompyuter bosh sahifasi (2-variant): ko'k bosh qism, xizmat qidiruvi, xizmatlar, to'rt qadam, ustalar / birinchi buyurtma / kafolat bloklari |
| `src/components/Showcase.tsx` (web), `catalog/catalog.controller.ts` `GET /api/recent-jobs` (API) | Mehmon bosh sahifasi bloklari: so'nggi 12 tasdiqlangan ish (xizmat, tuman, sana, narx, yulduz — shaxsiy ma'lumotsiz, kafolat chaqiruvlarisiz), raqamlar (10 ta ishdan keyin ko'rinadi), tumanlar, 4 ta savol, «Usta bo'lib ishlamoqchimisiz?» |
| `src/pages/InfoPages.tsx`, `src/components/InfoPage.tsx` | `/biz-haqimizda`, `/qanday-ishlaydi`, `/buyurtma-berish`, `/ustalar-uchun`, `/kafolat` (telefonda ham) |
| `src/chunkReload.ts`, `src/components/RouteError.tsx` | Yangilanishdan keyin eski tab o'chgan faylni so'rasa — bir marta qayta yuklash (10 s); o'z xato sahifamiz |
| `src/components/Splash.tsx`, `Backdrop.tsx`, `Confetti.tsx`, `src/motion.ts`, `src/app.css` | Ochilish ekrani, ko'k-sariq tuman va 3D sharlar, konfetti, `glass`/`rise`/`press` uslublari, narx sanash; «harakatni kamaytirish»da o'chadi |
| `src/pages/Welcome.tsx`, `src/auth/welcome.ts` | `/salom` — kirish va ro'yxatdan o'tishdan keyin kutib olish |
| `src/components/AuthLayout.tsx`, `Mascot.tsx`, `CheckOrbit.tsx`, `Field.tsx`, `Button.tsx` | Kirish kartasi: ko'zli yuzcha (matnga qaraydi, parolda ko'zini yumadi, xatoda xafa), parol tekshiruvi (aylanuvchi katakchalar → yashil ✓), suzuvchi maydon nomlari, parolni ko'rsatish, xatoda karta silkinadi |
| `src/auth/` | `useMe`, `useLogin`, `useRegister`, `useLogout`, `RequireRole`, rol bo'yicha bosh sahifa |
| `src/api/client.ts`, `src/api/errors.ts` | `api()` va xato kodini tanlangan tildagi matnga aylantirish |
| `src/i18n/` | 6 til lug'ati (`uz` asosiy faylda, qolganlari tanlanganda `import()` bilan yuklanadi), til tugmasi |
| `src/theme/` | Tun/kun ko'rinishi va 6 ta ilova rangi (`data-accent`: ko'k, zumrad, binafsha, olovrang, pushti, firuza; `hs.accent`) |
| `src/components/AccentPicker.tsx` | Rang tanlagich — bosh sahifa, bo'lim sahifasi va profillarning pastida |
| `src/catalog/` | `categories.ts` (bo'limlar tuzilmasi), `hooks.ts` (`useCatalog`, `useDistricts`), `pricing.ts` (ko'rik 50 000, shoshilinch +30%) |
| `src/orders/`, `src/addresses/` | Buyurtma va manzil hooklari, turlar, `format.ts` (sana va oy nomlari lug'atdan, Toshkent soati, kelish oralig'i) |
| `src/components/AddressFields.tsx` | Manzil shakli: «Joylashuvimni aniqlash» (tuman va ko'chani to'ldiradi), uy raqami |
| `src/pages/OrderPage.tsx` | Buyurtma berish (bitta sahifa): manzil, aloqa telefoni, vaqt (kun + 2 soatlik oraliq), «Narxni usta aytadi» → «Buyurtma berish» |
| `src/pages/OrdersPage.tsx`, `OrderStatusPage.tsx`, `ProfilePage.tsx`, `UrgentPage.tsx` | Buyurtmalarim, holat (tarix, «~N daqiqa», usta, bekor qilish), profil va manzillar, shoshilinch chaqiruv |
| `src/master/`, `src/pages/Master*.tsx` | Usta ekranlari: ariza, kutish, yangi buyurtmalar (joylashuv, masofa), buyurtmani olish, mening buyurtmalarim, holat tugmalari, Yandex Xarita va yo'l, manzil bosilsa Yandex Go taksi, profil |
| `src/panel/` | **Ustalar paneli** (`panel.` manzili): `host.ts` (`isPanelHost`, `panelUrl`, `appUrl`), `mode.tsx`, `PanelShell` (yon menyu ≥ 1024 px, tor ekranda pastki menyu), kirish, mijozga «Bu sayt ustalar uchun», adminni asosiy saytga o'tkazish (`AdminToApp`); usta sahifalari shu qobiqda. Admin ustalar sahifalari shu papkada, lekin asosiy saytda `/admin/ustalar`: `MastersPage` (jadval, qidiruv, filtr), `NewMasterPage` (uchta tekshiruv belgisi, bir martalik parol), `MasterDetailPage` (tahrirlash, yangi parol, to'xtatish, qayta yoqish, tasdiqlash) |
| `src/pages/ChangePasswordPage.tsx`, `src/components/ChangePassword.tsx` | `/yangi-parol` — majburiy (admin bergan paroldan keyin) va ixtiyoriy parol almashtirish |
| `src/components/PasswordReset.tsx`, `src/pages/PasswordResetPages.tsx` | `/parolni-unutdim` (Telegram botga havola yoki qo'llab-quvvatlash) va `/parolni-tiklash/:token` (yangi parol → darhol kirish); panelda ham |
| `src/pages/AdminOrdersPage.tsx`, `AdminOrderPage.tsx` | `/admin/buyurtmalar` — filtr, «Kutmoqda» belgisi; tafsilot, ustaga belgilash, bekor qilish |
| `src/pages/AdminServicesPage.tsx`, `AdminUsersPage.tsx` | `/admin/xizmatlar` narxlar; `/admin/foydalanuvchilar` qidiruv va yangi parol |
| `src/components/Dialog.tsx` | Umumiy oyna: fon `inert`, fokus ichida, Esc, yopilganda fokus qaytadi |
| `src/components/TabBar.tsx`, `CustomerScreen.tsx` | Mijoz sahifalarining pastki menyusi va umumiy ramkasi |
| `public/manifest.webmanifest`, `public/icon-*.png` | Telefonga o'rnatish (belgi, nom, to'liq ekran) |
| `src/pages/` | Kirish, ro'yxatdan o'tish, mijoz/usta/admin bosh sahifalari, bo'lim sahifasi |
| `src/components/` | `Button`, `Field`, `FormError`, `AppHeader`, `AuthLayout`, `LanguageSwitcher`, `ThemeToggle`, bayroqlar |

**Boshqalar:** `scripts/db.mjs` (`pnpm db:start|stop|status` — loyihaning o'z Postgres'i `D:\home-service-db`, port
5433), `dizayn/` (logo va ekran qoralamalari).

## Ishga tushirish (qisqa)

`pnpm dev:api` (bazani ham yoqadi) va `pnpm dev:telefon` (sayt, telefondan ham ochiladi) — ikkita oynada.
Sayt `http://localhost:5190`. Testlar: `pnpm test`.
To'liq: `docs/ishga-tushirish.md`.

## Tayyor

- **Parolni Telegram orqali tiklash** (2026-12-31, Samandar: «parolni unutsa tiklash yo'li kerak»; Samandar Telegram
  botni tanladi — SMS pullik). Kirish sahifasida (sayt va panel) «Parolni unutdingizmi?» → `/parolni-unutdim` →
  «Telegram'da ochish» (`t.me/<bot>?start=reset`). Bot «📱 Raqamni yuborish» tugmasini chiqaradi; foydalanuvchi o'z
  kontaktini yuboradi (Telegram raqamni o'zi tasdiqlaydi; boshqaning kontakti rad etiladi). Raqam hisobga mos kelsa, bot
  15 daqiqalik bir martalik havola yuboradi (usta — panel manzili, boshqalar — sayt): `/parolni-tiklash/<token>` da yangi
  parol → eski sessiyalar chiqadi, foydalanuvchi darhol kiradi, `mustChangePassword` olib tashlanadi. Yangi havola
  eskisini bekor qiladi. Bot `/reset` buyrug'ini ham tushunadi. `GET /api/settings` → `telegramBot` (bot yo'q bo'lsa
  sahifa qo'llab-quvvatlash manzillarini ko'rsatadi). Migratsiya `20261231110000_password_reset` (`PasswordReset`).
  **Serverda ishlashi uchun Telegram bot yoqilishi kerak** (pastda, keyingi qadamlar).

- **Kelish vaqti faqat 08:00–21:00** (2026-12-31, Samandar: «usta kunduzgi soat 8 dan kechki 9 gacha»). Buyurtmada
  soat oraliqlari: 08–10, 10–12, 12–14, 14–16, 16–18, 18–20 va 20–21 (oldin 00–24, 12 ta). Server `order.dto.ts`
  faqat 8–20 juft soatni qabul qiladi, oraliq 21:00 da tugaydi; sayt `orders/format.ts` (`VISIT_HOURS`,
  `windowEnd`). Bugungi oraliqlar tugasa «Bugungi ish vaqti tugadi…» yozuvi. Eski tungi buyurtmalar avvalgidek
  ko'rsatiladi (masalan «22:00–24:00»). «Tezroq» (shoshilinch) chaqiruv cheklanmadi.

- **Manzilni xaritada belgilash** (2026-12-31, Samandar: «buyurtmachi kartaga kirib, manzil qayerdaligini o'zi
  belgilasin»). Manzil shaklida «Joylashuvimni aniqlash» yonida «Xaritada belgilash»: dialogda Leaflet + OpenStreetMap
  xaritasi (kalitsiz, faqat dialog ochilganda yuklanadi — `components/MapView.tsx` lazy), o'rtada qotgan pin; mijoz
  xaritani surib «Shu joy» bosadi → nuqta `GET /api/geo/reverse` dan tuman va ko'chani to'ldiradi, koordinata
  buyurtma/manzilga yoziladi (GPS bilan bir xil yo'l, `AddressFields.fill`). Avval nuqta bo'lsa xarita shu joydan,
  bo'lmasa Toshkent markazidan ochiladi. Paket `leaflet` 1.9.4.

- **Dezinfeksiya, Mebel va Malyarka bo'limlari** (2026-12-30, Samandar; narxlar internetdan, taxminiy, admin
  «Xizmatlar»da o'zgartiradi). Hammasi «…dan», 1–2 xonali uy yoki 10 m² gacha:
  **Dezinfeksiya** — tarakan 300 000, klop 350 000, kalamush/sichqon 400 000, chumoli/burga/pashsha 300 000,
  virus/mog'or 300 000, boshqa — joyida (manba: bermuda.uz, service-eco.uz, OLX, birbir.uz; 1 xonali kvartira
  300–500 ming). **Mebel** — shkaf/komod yig'ish 200 000, oshxona 400 000, ta'mir 100 000, ajratish 150 000,
  polka osish 80 000, boshqa (manba: vsemastera.com, master-mebel.gl.uz: 200–600 ming). **Malyarka** — devor bo'yash
  300 000, shpaklyovka+bo'yash 650 000, shift 450 000, gulqog'oz 300 000, darz/dog' 150 000, boshqa (manba: kslux.uz,
  service-eco.uz: bo'yash 25–33 ming/m², shpaklyovka 30–45 ming/m²). Migratsiyalar `20261230110000…`,
  `20261230120000…`; 7 bo'lim, 48 xizmat.

- **Abonement vaqtincha o'chirildi** (2026-12-30, Samandar: «hozircha barcha abonement qismini o'chirib tursang»).
  Kalit — server `.env` dagi `SUBSCRIPTION_ENABLED`: yozilmagan yoki `0` — o'chiq, `1` — yoqiq (keyin `pm2 restart
  home-service-api`). O'chiq bo'lsa: har bir tasdiqlangan usta yangi buyurtmalarni ko'radi va oladi, admin istalgan
  ustaga belgilaydi, Telegram xabari hamma mos ustaga ketadi (`master/subscription.ts canWork`). Saytda abonement
  ko'rinmaydi: usta profilidagi plitka, «Abonement tugagan» bloki, admin ustalar jadvali ustuni, usta sahifasidagi
  «+1 oy», bosh sahifadagi son, «Hisob-kitob» bandi; mehmon va yordam sahifalarida «hozircha ustalar uchun bepul»
  matni (6 tilda `…Free` kalitlari). Holat `GET /api/settings`, `subscription.enabled`, overview
  `subscriptionEnabled` orqali keladi. Kod, to'lovlar tarixi va `subscribedUntil` saqlanadi. Testlarda kalit yoqiq
  (`test/setup-env.ts`), o'chiq holat alohida tekshiriladi.

- **Usta profili — «Asboblar paneli» (B varianti)** (2026-12-30, Samandar tanladi; maket
  `dizayn/usta-profil/variantlar.png`, falsafa `dizayn/usta-profil/falsafa.md`): `pages/MasterProfilePage.tsx` —
  ism, telefon, holat; 4 plitka: reyting, bu oy daromad (`/master/earnings` dan Toshkent oyi bo'yicha, bosilsa
  `/usta/daromad`), abonement (qolgan kun aylanasi, tugash sanasi), bajarilgan ishlar; «Bo'limlarim» (belgilar,
  tumanlar, yashash joyi, «O'zgartirish» → `/usta/ariza`); «Sozlamalar» va «Yordam». Telegram, parol, ilova rangi,
  hujjatlar, chiqish va hisobni o'chirish yangi `/usta/profil/sozlamalar` sahifasida (`pages/MasterSettingsPage.tsx`).

- **Usta o'zi ro'yxatdan o'tadi va Eshik bo'limi** (2026-12-30, Samandar: «ustani admin ro'yxatga olmasin, usta ilovadan
  o'zi ro'yxatdan o'tsin»; reja `docs/rejalar/2026-12-30-usta-royxatdan-otish.md`). 2026-12-21 dagi «ustani admin
  qo'shadi» qarori o'rniga: `/royxatdan-otish` da «Mijozman / Ustaman» tanlovi (`?rol=usta` — usta tanlangan; panel
  kirish sahifasida «Usta bo'lib ro'yxatdan o'tish» havolasi). Usta: 1) ism, telefon, parol → `MASTER`, `PENDING`,
  `appliedAt = null`; 2) `/usta` da ariza ustasi `pages/MasterApply.tsx` — bo'lim(lar); 3) yashash tumani va manzili,
  ish tumanlari, o'zi haqida → `PUT /api/master/application` (`appliedAt` qo'yiladi). Keyin «Arizangiz ko'rib
  chiqilmoqda»; rad etilsa ariza qayta to'ldiriladi. Admin ariza to'ldirilmagan ustani tasdiqlay olmaydi
  (`APPLICATION_INCOMPLETE`), usta sahifasida «Yashash joyi». «Yangi usta» tugmasi yashirildi (sahifa va API qoldi).
  Yashash joyi butun O'zbekiston bo'yicha (Samandar, 2026-12-30): avval viloyat (14 ta, Qoraqalpog'iston va Toshkent
  shahri bilan), keyin tuman yoki viloyatga bo'ysunuvchi shahar (205 ta) — ro'yxat `apps/api/src/catalog/regions.ts`
  (manba: uz/en Wikipedia, shaharlar qo'lda qo'shilgan), `GET /api/regions`; viloyat nomlari 6 tilda `regions`
  lug'atida, tuman nomlari o'zbekcha. `MasterProfile.homeRegion`, `homeDistrict` (slug), `homeAddress`; migratsiya
  `20261230100000_master_home_region` oldingi `homeDistrictId` ni olib tashlaydi. Ish tumanlari hozircha Toshkentning
  12 tumani. **Eshik**: 6 xizmat (qulf 100 000; sozlash 80 000 dan; dovodchik
  150 000; ichki eshik 300 000 dan; metall eshik 500 000 dan; boshqa — joyida), narxlar taxminiy, admin «Xizmatlar»
  sahifasida o'zgartiradi. Migratsiyalar `20261230090000_eshik_category`, `…090100_eshik_services`,
  `…090200_master_home`.

- **Telegram bildirishnomalari** (2026-12-24, reja `docs/rejalar/2026-12-24-chat-telegram.md`): profil sahifasida
  «Telegramni ulash» (bir martalik kod, 15 daqiqa, `/start <kod>`), «Uzish», bot `/stop`. Mijozga: usta oldi, ish
  tugadi, ustadan chat xabari. Ustaga: tumani/bo'limiga yangi buyurtma (faqat tasdiqlangan va abonementi faol),
  admin belgiladi, mijoz bekor qildi, mijozdan chat xabari. `src/telegram/`, migratsiya `20261224160000_telegram`.
  Muhit: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET`, `APP_URL`, `PANEL_URL`
  (`TELEGRAM_POLLING=1` lokal). **Serverda hali o'chiq**: Samandar @BotFather'da bot ochib, `.env` ga yozishi va
  `setWebhook` chaqirishi kerak (`docs/ishga-tushirish.md`).
- **Buyurtma chati** (2026-12-24, Samandar: gigexchange funksiyalari «barini qil»; reja
  `docs/rejalar/2026-12-24-chat-telegram.md`): mijoz va biriktirilgan usta buyurtma sahifasida yozishadi, admin
  o'qiydi. Faol holatlarda yoziladi, keyin faqat o'qiladi; 10 s da yangilanadi, oxirgi 200 xabar. API
  `src/chat/order-chat.service.ts` (`send` — Telegram ilgagi joyi), migratsiya `20261224150000_order_messages`,
  web `components/OrderChat.tsx`. Usta almashsa, yangi usta eski yozishmani ko'radi, eskisi ko'rmaydi.
- **Bosh sahifa bloklari** (2026-12-24, Samandar: gigexchange.com «Best Home Services Apps» sahifasini o'rganib
  qo'shimchalarini qo'shish): undagi so'nggi ishlar lentasi, statistika, davlatlar ro'yxati, FAQ va «Join as a Pro»
  g'oyalari bizning uslubda — «So'nggi bajarilgan ishlar» lentasi, «Raqamlarda» (ish, usta, o'rtacha baho; 10 ta
  ishdan kam bo'lsa yashirin), «Qaysi tumanlarda ishlaymiz», 4 ta savol + «Barcha savollar», ustalarga taklif
  (69 000 so'm). Telefon va kompyuter mehmon bosh sahifasida. wmtips.com sahifasi bot tekshiruvi sabab o'qilmadi.
- **Katalog narxlari mijozga qaytdi** (2026-12-24, Samandar: «narxlarini qaytarib qo'ysang»): bo'lim sahifasi, mehmon
  va kompyuter bosh sahifasida har xizmat yonida narx belgisi (`components/PriceTag.tsx`: aniq, «dan» yoki «Usta ko'rib
  aytadi»), buyurtma sahifasida o'sha narx va «Yakuniy narxni usta joyida aytadi». Shoshilinch +30% va ko'rik haqi
  qaytmadi; buyurtmalarim va holat sahifasida faqat usta yozgan yakuniy narx. To'lov usuli va 15% ulush qaytmadi.
- **Ustalar abonementi va narxsiz buyurtma** (2026-12-24, Samandar: «faqat ustalardan abonement olamiz», «narxni usta
  belgilaydi»; dizayn `docs/rejalar/2026-12-24-abonement.md`, reja `…-abonement-reja.md`): 15% ulush, qarz chegarasi,
  «To'landi» va naqd/karta tanlovi, ustaning to'lov kartasi olib tashlandi. Usta 30 kunlik abonement oladi: admin pulni
  olib usta sahifasida **«+1 oy»** bosadi (summa — **69 000 so'm** oldindan yozilgan, Samandar 2026-12-24; 0 = bepul oy; muddat eski muddatdan davom etadi), tarix
  `SubscriptionPayment` da, `MasterProfile.subscribedUntil` (migratsiya `20261224090000_subscription`,
  `src/master/subscription.ts`). Abonementsiz usta yangi buyurtmalarni ko'rmaydi va ololmaydi
  (`SUBSCRIPTION_REQUIRED`), admin unga belgilay olmaydi (kafolat chaqiruvi mustasno); olgan ishini tugatadi. Usta
  ilovasida `components/SubscriptionNotice.tsx` («…gacha», 3 kun qolganda ogohlantirish, tugagan bo'lsa blok). Admin:
  ustalar jadvalida «Abonement» ustuni, usta sahifasida abonement va tarix, «Hisob-kitob» → «Abonementlar» (oy jami,
  `GET /api/admin/payments`), bosh sahifada faol abonementlar soni. Mijoz hech qayerda narx ko'rmaydi («Narxni usta
  joyida, ishni ko'rib aytadi»), shoshilinchga qo'shimcha yo'q; usta «Tugatdim» da ish narxini har doim yozadi
  (kafolat ishida yozmaydi), mijoz uni «Ish narxi» sifatida ko'radi (`finalPrice`). Katalog narxlari faqat admin uchun
  ichki. «Kafel» → **«Kafel va hammom»**: vanna, rakovina, unitaz, osma unitaz, smesitel, oyna/javoncha (narxsiz,
  migratsiya `20261224090100_bath_services`). Matnlar 6 tilda qayta yozildi. Bazadagi eski ustunlar tarix uchun qoldi.
- **Bitta admin panel** (2026-12-24, Samandar: «ikkita admin panel bo'lib qolgan, bitta qilish kerak»): ustalar
  ro'yxati, yangi usta va usta sahifasi asosiy saytga ko'chdi (`/admin/ustalar`, `/admin/ustalar/yangi`,
  `/admin/ustalar/:id`). Admin yon menyusida «Ustalar» bandi (Buyurtmalardan keyin), telefonda admin bosh sahifasidagi
  «Ustalar» kartasi sayt ichida ochiladi. `panel.` manzili faqat ustalar uchun; adminni asosiy saytga o'tkazadi.
- **Qisqa buyurtma jarayoni** (2026-12-24, Samandar: «byurokratiyaga o'xshaydi»; reja
  `docs/rejalar/2026-12-23-qisqa-jarayon-tolov.md`): `NEW → ACCEPTED → DONE_BY_MASTER → CONFIRMED`. «Yo'lga chiqdim»,
  «Boshladim», smeta va admin belgilashini ustaning qabul/rad etishi olib tashlandi (endpointlar yo'q); admin
  belgilasa darhol `ACCEPTED`. «…dan» va «Joyida» ishlarda usta «Tugatdim» da yakuniy ish narxini yozadi (`amount`,
  `quoteStatus = APPROVED`, narx qayta hisoblanadi). Migratsiya `20261223100000_short_flow` eski `ASSIGNED`,
  `ON_THE_WAY`, `IN_PROGRESS` buyurtmalarni `ACCEPTED` ga o'tkazadi (enum qiymatlari tarix uchun qoladi). Mijoz
  `NEW`/`ACCEPTED` da bekor qiladi. Matnlar (qanday ishlaydi, yordam, shartlar, maxfiylik) 6 tilda yangilandi.
- **To'lov usuli** (2026-12-24, Payme/Click shartnomasi yo'q): buyurtmada majburiy «Naqd» / «Karta»
  (`Order.paymentMethod`, migratsiya `20261223110000_payment_method`). Karta = ustaning kartasiga o'tkazma: usta
  profilida «To'lov kartasi» (`MasterProfile.payoutCard`, 16 raqam), mijoz qabul qilingandan keyin ko'radi va
  nusxalaydi. Hech kimning kartasidan pul yechilmaydi, karta raqami saytga kiritilmaydi. Pul ustaga tushadi — ulush va
  qarz chegarasi o'zgarmadi. Onlayn to'lov shartnomadan keyin shu tanlovga ulanadi.
- **Kafel bo'limi** (2026-12-24; reja `docs/rejalar/2026-12-23-kafel-bolimi.md`): uchinchi bo'lim, 6 xizmat
  (germetik 150 000; singan kafel 200 000 dan; zatirka 200 000 dan; vanna ekrani 450 000 dan; yotqizish 4 m² gacha
  550 000 dan; boshqa — joyida), migratsiyalar `20261223090000_kafel_category`, `20261223090100_kafel_services`.
  OLX'dagi kafelchilar ro'yxati (ustalarni topish uchun) faqat lokal: `docs/tadqiqot/kafel-ustalar.md` (git'ga
  tushmaydi).

- **Admin ro'yxatlari** (2026-12-23, Samandar skrinshotlari va maket; reja `docs/rejalar/2026-12-23-admin-royxatlar.md`):
  buyurtmalarda 10 ta holat tugmasi o'rniga 5 guruh tab va sonlar (Kutayotganlar, Yangi, Jarayonda, Yakunlangan,
  Bekor qilingan, Hammasi; `GET /api/admin/orders?group=` → `counts`), kompyuterda jadval. Foydalanuvchilarda jonli
  qidiruv (300 ms, Enter darhol, tozalash, «N ta topildi»), rol tablari (`?role=CUSTOMER|MASTER` → `counts`), jadval.
  Umumiy `components/FilterTabs.tsx`. Eski `status`/`waiting` parametrlari ishlayveradi.
- **Tadqiqotdan chiqqan kichik g'oyalar** (2026-12-21; reja `docs/rejalar/2026-12-21-tadqiqot-goyalari.md`):
  **qarz chegarasi** — ustaning to'lanmagan ulushi `MASTER_DEBT_LIMIT` ga (standart 300 000 so'm, server `.env`) yetsa,
  yangi buyurtmalar ko'rinmaydi, ololmaydi, admin belgilay olmaydi (kafolat chaqiruvi bundan mustasno); 70% dan
  ogohlantirish; admin «To'landi» bossa o'zi ochiladi (`src/master/debt.ts`, `components/DebtNotice.tsx`).
  Mijoz buyurtmasida usta yonida **«Shaxsan tekshirilgan»** belgisi (`verifiedAt` bor usta). Ishni tasdiqlashda
  ixtiyoriy **«Jami qancha to'ladingiz?»** (`Order.paidAmount`, migratsiya `20261221180000_paid_amount`) — admin
  buyurtmada ko'radi, kutilgandan ko'p bo'lsa ogohlantirish. Kafolat matni: faqat ilova orqali berilgan buyurtmadagi
  ish uchun. Ko'rik haqi matni: ish qildirilsa alohida olinmaydi (kod avvaldan shunday).
- **Ustalar paneli** (2026-12-21, Samandar qarori; reja `docs/rejalar/2026-12-21-ustalar-paneli.md`): ilovada faqat
  mijoz ro'yxatdan o'tadi. Ustalarni jamoa topadi, shaxsan uchrashadi va admin paneldan ro'yxatga oladi (uchta
  tekshiruv belgisi; pasport raqami va surati saqlanmaydi). Tizim parol yaratib bir marta ko'rsatadi, usta birinchi
  kirishda o'zinikini qo'yadi. Usta ilovaga ham, panelga ham kiradi; tumanlarini o'zi, bo'limini faqat admin
  o'zgartiradi. Admin ustani sabab bilan to'xtatadi (kira olmaydi, faol buyurtmalari navbatga qaytadi) va qayta
  yoqadi. Usta hujjat rasmi yuklash olib tashlandi. Migratsiya `20261221150000_master_panel`.
- 0-bosqich: kirish, uch rol (mijoz, usta, admin), rol bo'yicha sahifalar, admin hisobi.
- Mijozda Elektrik va Santexnik bo'limlari va xizmatlar ro'yxati (buyurtma hali yo'q).
- **Kutib olish va «jonli» dizayn** (Samandar videolari asosida, ranglar o'zgarmadi, 2026-12-16): ochilish ekrani
  (sessiyada bir marta), oynasimon kirish kartasi va suzuvchi sharlar, parol kuchi chizig'i, `/salom` («Salom, Ali!»,
  konfetti, mijozga Elektrik/Santexnik), oynasimon kartalar, sahifa xiralashib ochiladi, narxlar sanab chiqadi.
  Reja `docs/rejalar/2026-12-16-kutib-olish-dizayn.md`.
- **Kirish kartasi jonli** (yana ikki video, 2026-12-16): ko'zli yuzcha (logomiz), suzuvchi maydon nomlari,
  parolni ko'rsatish tugmasi, nuqtali fon; «Kirish» bosilganda parol tekshiruvi animatsiyasi (kamida 0,9 s), to'g'ri
  bo'lsa yashil ✓ va «Parol to'g'ri!», keyin `/salom`; xato bo'lsa karta silkinadi, yuzcha xafa. Ro'yxatdan o'tishda
  ham shunday («Hisob ochilmoqda…»).
- **Narx yorliqlari va ilova rangi** (Samandar so'rovi, 2026-12-17): narxlar canvas-design skill bilan chizilgan dizayn
  bo'yicha (`dizayn/narxlar/`) — aniq narx to'liq rangli, «…dan» och rangli va sariq «DAN» belgisi, ko'rik sariq;
  foydalanuvchi 6 ta rangdan birini tanlaydi, butun ilova shu rangga o'tadi (logo ko'kligicha qoladi).
- **Play Market'ga tayyorgarlik** (2026-12-21): Android TWA loyihasi `apps/android` (paket `uz.homeservice.app`),
  `/maxfiylik`, `/shartlar`, `/hisobni-ochirish`, profilda «Hisobni o'chirish» (`POST /api/auth/delete-account`,
  anonimlashtirish, migratsiya `20261221090000_account_deletion`), maskable ikonka, `sw.js` + `offline.html`,
  do'kon matnlari va grafikasi `docs/play-market/`. Serverda nginx `/.well-known/` faqat fayl beradi (JSON).
- **MVP qolgani** (2026-12-20, reja `docs/rejalar/2026-12-17-smeta-baho-kafolat.md`): smeta («…dan» va «joyida»
  ishlarda usta joyida narx yuboradi, mijoz tasdiqlaydi yoki rad etadi — faqat ko'rik haqi), ish rasmlari (4 ta),
  baho (1–5, 14 kun), shikoyatlar (3 va pastroq baho ham), 30 kunlik bepul kafolat chaqiruvi (o'sha ustaga),
  platforma ulushi 15% (usta «Daromad», admin «Hisob-kitob» — «To'landi»), mehmon bosh sahifasi va `/yordam`,
  serverga chiqarish (Docker Compose, Caddy https, zaxira).
- **2-bosqich — admin paneli** (2026-12-17, reja `docs/rejalar/2026-12-17-bosqich-2-admin.md`): buyurtmalar ro'yxati
  (kutayotganlar tepada, «Kutmoqda 2 soat»), tafsilot va tarix, mos ustaga belgilash → usta «Qabul qilaman» /
  «Rad etaman» (qabul qilguncha manzil va telefon yashirin), admin istalgan bosqichda sabab bilan bekor qiladi,
  xizmat narxlari va faolligi, foydalanuvchiga yangi parol (bir marta ko'rsatiladi, eski sessiyalar chiqadi).
  Admin sahifalari telefon ramkasisiz, keng ekranda.
- **3-bosqich — usta ekranlari** (2026-12-17; usta o'zi tanlaydi): ariza → admin tasdig'i → yangi buyurtmalar masofa
  bilan → olish → manzil, mijoz telefoni, Yandex Xarita va yo'l → yo'lga chiqdim / boshladim / tugatdim (izoh,
  material) → mijoz tasdiqlaydi. Reja `docs/rejalar/2026-12-17-bosqich-3-usta.md`. Smeta va «oldin/keyin» rasmlari
  hali yo'q.
- **Kelish vaqti oralig'i** (2026-12-17): mijoz kalendar kataklaridan (4×2) «Tezroq» yoki bir haftalik kunlardan birini (Bugun, Ertaga, keyin «Shanba, 19-dek») va 2 soatlik oraliqni tanlaydi
  (istalgan soat). Serverda `visitStart` va `SCHEDULED` (migratsiya `20261217190000_visit_window`), o'tgan oraliq
  rad etiladi. Usta ekranlarida ham «Ertaga, 14:00–16:00». Oy nomlari endi 6 til lug'atida — Chrome'da o'zbekcha
  oy nomi yo'qligi sababli «M12 17» chiqayotgan edi.
- **Manzil joylashuv bo'yicha** (Samandar so'rovi, 2026-12-16): «Joylashuvimni aniqlash» → tuman va ko'cha o'zi
  to'ladi, mijoz faqat uy raqamini yozadi; manzil va buyurtmada koordinata saqlanadi, holat sahifasida «Xaritada
  ochish». Telefon joylashuvni faqat https da beradi (Wi-Fi orqali `http://10.x` da tugma ko'rinmaydi).
- **1-bosqich — mijoz buyurtmasi** (2026-12-16): katalog va narxlar bazada, 12 tuman, manzillar, buyurtma berish
  (muammo, 1–3 rasm, shoshilinch +30%, ko'rik 50 000, manzil, vaqt, jami), buyurtmalarim, holat sahifasi (tarix,
  usta kelish vaqti, bekor qilish sabab bilan), profil, bosh sahifadagi 5 g'oya, telefonga o'rnatish. Reja
  `docs/rejalar/2026-12-16-bosqich-1-buyurtma.md`. Holatni usta va admin o'zgartiradigan ekranlar — 2–3-bosqichda.
- **Elektrik narxlari** (Samandar tasdiqladi, 2026-12-16; ish haqi, material alohida, usta kelishi narx ichida):
  rozetka/kalit 60 000, chiroq/qandil 100 000, avtomat 80 000, sim ta'miri 100 000, yangi liniya 150 000 dan,
  boshqa — usta ko'rib aytadi. Internetdagi Toshkent narxlaridan (DomService, Ustabor, Service-eco, OLX) olingan,
  taxminiy; 1-bosqichda serverga, 2-bosqichda admin panelida o'zgartiriladigan bo'ladi.
- **Santexnik narxlari** (Samandar tasdiqladi, 2026-12-16; shu qoidalar bilan): kran 100 000, quvur oqishi 120 000 dan,
  unitaz va rakovina 150 000 dan, suv isitgich 250 000 dan, tiqilgan quvur 100 000, boshqa — usta ko'rib aytadi
  (manbalar: santehnik.uz, Service-eco, ServiceOne, OLX).
- 6 til (bayroqli tugma), tun/kun ko'rinishi, server xatolari tanlangan tilda.
- Kompyuterda veb-sayt (≥ 1024 px, faqat CSS `lg:`), telefonda ilova ko'rinishi; telefonda Wi-Fi orqali ochish
  (`pnpm dev:telefon`). Reja `docs/rejalar/2026-12-23-kompyuter-sayti.md`. Testlar telefon kengligida ishlaydi:
  `vitest.setup.ts` `.hidden` ni yashiradi — kompyuter qismlarini `{ hidden: true }` bilan so'rang.
- Admin va usta uchun yon menyu (kompyuter, ≥ 1024 px): asosiy saytda tepa menyu va footer o'rniga ustalar
  panelidagi yon menyu (`components/SideMenu.tsx`, bandlar `site/side.tsx`); adminda «Bosh sahifa» bandi yo'q, logo
  `/admin` ga. Reja `docs/rejalar/2026-12-23-ish-menyusi.md`, `-reja.md`.
- **Kirish telefon + parol, kodsiz** (Samandar qarori, 2026-12-16): ro'yxatdan o'tish bitta qadam; parolni unutganda
  Telegram bot orqali o'zi tiklaydi (2026-12-31), Telegrami yo'q bo'lsa admin yangi parol beradi. Reja `docs/rejalar/2026-12-16-telefon-kirish.md`. SMS va email kod bilan
  tasdiqlash git tarixida bor (`b646063`/`d24f99c` SMS, `1584111`/`a81bb1e` email) — kerak bo'lsa qayta ulanadi.
- Demo hisoblar (faqat lokal bazada): mijoz `+998 90 111 11 11`, usta `+998 90 222 22 22`, admin `.env` dagi
  `ADMIN_PHONE`; parollar `C:\Users\Админ\Desktop\home-service-demo-hisoblar.txt` da (git'da yo'q).

## Hozir ketayotgan ish

Yo'q — keyingi qadamni Samandar tanlaydi.

## Keyingi qadamlar

0. **Telegram botni serverda yoqish** — parolni tiklash va xabarnomalar shunga bog'liq: Samandar @BotFather'da bot
   ochadi, server `.env` ga `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET`, `APP_URL`,
   `PANEL_URL` yoziladi va `setWebhook` chaqiriladi (`docs/ishga-tushirish.md`).
0. **Ustalarni taklif qilish:** endi usta o'zi ro'yxatdan o'tadi — havola
   `https://homeservice.93-127-160-253.sslip.io/royxatdan-otish?rol=usta`; eshik narxlarini 3–5 eshiksoz bilan tekshirish.
0. **Kafelchi ustalar:** `docs/tadqiqot/kafel-ustalar.md` dagi 46 ta e'lon beruvchiga qo'ng'iroq, uchrashuv va panelda
   «Kafel» bo'limi bilan ro'yxatga olish; 3–5 ustadan germetik, kafel almashtirish va vanna ekrani narxini tekshirish.
1. **Play Market** (2026-12-21 tayyorlandi, `docs/play-market/README.md`): Samandar Android Studio o'rnatadi, imzo
   kalitini yaratadi (parolni o'zi), `.aab` yig'adi, Play Console hisobini ochadi (25 $), keyin ikkita SHA-256 barmoq
   izi bilan `apps/web/public/.well-known/assetlinks.json` qo'shiladi. Serverda `VITE_SUPPORT_EMAIL` (va telefon,
   Telegram) yozilib, sayt qayta build qilinishi kerak.
2. O'z domeni (masalan `homeservice.uz`): A yozuvi `93.127.160.253` ga, keyin nginx `server_name` va certbot; Android
   ilovada ham `hostName` va yangi reliz.
2. Yordam sahifasi uchun haqiqiy qo'llab-quvvatlash telefoni va Telegram (`VITE_SUPPORT_PHONE`, `VITE_SUPPORT_TELEGRAM`).
3. Uch rol bilan telefonda boshidan oxirigacha sinov (haqiqiy ustalar bilan), qozoq/qirg'iz/tojik/rus/ingliz matnlarini
   ona tili egasi tekshiradi.
4. Keyingi bosqichlar (tadqiqot tartibi bo'yicha): **Telegram bot xabarnomasi** (usta va mijozga, zaxirasiga SMS) —
   eng katta foyda, BotFather tokeni Samandardan; har buyurtmadan keyin nazorat xabari; keyin Click/Payme orqali usta
   balansi va onlayn to'lov, «mening ustam», tavsiya chegirmasi, korxonalar bilan shartnoma. Tadqiqot hisoboti
   faqat lokal: `docs/tadqiqot/` (git'ga tushmaydi — repo ochiq, hisobotda zaif joylar yozilgan).
5. Ustalar yozgan narxlar to'plangach, o'z narxlarimizni shu ma'lumotdan qo'yish (admin «Xizmatlar» sahifasidagi ichki narxlar shu uchun).

## Ochiq savollar (Samandar)

1. Yangi ustaga sinov muddati: 1 hafta bepulmi yoki birinchi to'lov 1 oy + 1 hafta? (Samandar javobi kutilmoqda)
2. Qo'llab-quvvatlash telefoni va Telegram manzili.

## Ishga tushirishdan oldin (5-bosqich)

- Qolgan audit takliflari (kichik): usta so'rovlarida profil ikki marta o'qiladi; buyurtma ro'yxatlarida `take` chegarasi
  yo'q; `OrderPage` ni ikki qadam komponentiga bo'lish; fayl turi/hajm qoidalari ikki joyda takrorlanadi.

- **Migratsiyalar** `20261216120000_email_login` (hamma foydalanuvchilarni o'chiradi) va `20261216150000_phone_login`
  (takroriy telefonli hisoblardan eng eskisidan boshqasini o'chiradi) — server bazasi birinchi marta noldan yaratiladi,
  ular haqiqiy foydalanuvchilari bor bazaga hech qachon qo'llanmasin. Serverga chiqishdan oldin migratsiyalarni bitta
  toza boshlang'ich migratsiyaga yig'ish tavsiya etiladi.
- **Parol taxminiga qarshi:** hozir yagona himoya — IP bo'yicha throttle (daqiqasiga 5). Proksi sozlamasi
  (`trust proxy`), bitta raqam bo'yicha noto'g'ri urinishlarni sanash va vaqtincha bloklash.
- Telefonni tasdiqlash (SMS — Eskiz.uz) kerak bo'lsa, git tarixidagi kodni qayta ulash; `PHONE_TAKEN` raqam ro'yxatda
  borligini oshkor qiladi (Samandar qarori kutilmoqda).
- Qozoq, qirg'iz, tojik (rus, ingliz) matnlarini ona tili egasi tekshiradi.
- Qolgan admin sahifalarini (buyurtmalar, narxlar, shikoyatlar, hisob-kitob) ham panelga ko'chirish — Samandar
  hozircha faqat «Ustalar» ni tanladi; admin ikki manzilda ikki marta kiradi.
- Shaxsiy ma'lumotlar qonuni: O'zbekiston fuqarolari ma'lumotlari mamlakat ichidagi serverda saqlanishi talabi —
  VPS chet elda bo'lsa huquqshunos bilan tekshirish.
- **Joylashuvdan manzil:** hozir kalitsiz OpenStreetMap (soniyasiga 1 so'rov). Samandar: Yandex kaliti hozir kerak emas;
  yuk oshsa `YANDEX_GEOCODER_KEY` (kod tayyor, `docs/ishga-tushirish.md`). Yandex tijorat shartlari va tarifini tekshirish; sayt https bilan bo'lishi shart.

## Qoidalar (qisqa)

Kodda izoh yozilmaydi; `.env` va parollar git'ga tushmaydi; har tugagan va tekshirilgan ish `main` ga push qilinadi;
qo'llangan migratsiya tahrirlanmaydi; saytdagi hamma matn lug'atda; repo ochiq (public).
