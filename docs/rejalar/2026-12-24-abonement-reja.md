# Abonement va narxsiz buyurtma — ish rejasi

> Bajarish: superpowers:executing-plans (shu sessiya). Qadamlar `- [ ]`.

**Maqsad:** ulush/qarz o'rniga ustalar oylik abonementi (admin qo'lda yoqadi), mijozga narx va to'lov tanlovi
ko'rinmaydi, «Kafel va hammom» xizmatlari.

**Dizayn:** `docs/rejalar/2026-12-24-abonement.md` (shu reja undan kelib chiqadi, ikkalasini o'qing).

**Texnologiya:** NestJS 11 + Prisma 6 (apps/api, Jest, `test` sxemasi), React 19 + TanStack Query (apps/web, vitest).

## Umumiy qoidalar

- Kodda izoh yo'q; sayt matnlari faqat `apps/web/src/i18n/` da, 6 tilda (uz, ru, en, kk, ky, tg).
- Qo'llangan migratsiyalar tahrirlanmaydi; eski ustunlar o'chirilmaydi.
- Server xato matni o'zbekcha; web `api/errors.ts` dagi kodlar ro'yxati server kodlari bilan teng (test bor).
- Abonement muddati 30 kun; summa butun son 0..10 000 000.
- API testlari o'z bazasida: `DATABASE_URL=<…/home_service_mine…> pnpm test`.

## E'tibor beriladigan holatlar

1. Abonement hali tugamagan ustaga «+1 oy» — muddat hozirdan emas, eski muddatdan +30 kun.
2. Abonementi tugagan usta allaqachon olgan `ACCEPTED` buyurtmani tugata oladi (finish bloklanmaydi).
3. Kafolat chaqiruvi (`warrantyOfId` bor) abonementsiz ustaga ham admin tomonidan belgilanadi.
4. Eski buyurtmalarda `platformFee` bor — endi hech qayerda qarz sifatida hisoblanmaydi, hisob o'chirishni to'smaydi.
5. «Tugatdim» da narx kiritilmasa — `QUOTE_INVALID` (hamma narx turida).

---

### 1-vazifa: Abonement — baza va server (apps/api)

**Fayllar:** yangi migratsiya `prisma/migrations/20261224090000_subscription/`; `prisma/schema.prisma`;
yangi `src/master/subscription.ts` (o'rniga `debt.ts` o'chiriladi); `master-orders.service.ts`,
`master-profile.service.ts`, `master.view.ts`, `master.errors.ts`, `admin-orders.service.ts`,
`admin-masters.service.ts`, `admin-payments.service.ts`, `admin.controller.ts`, `admin.dto.ts`, `auth.service.ts`,
`orders.service.ts`, `master-earnings.service.ts`; testlar `test/subscription.spec.ts` (yangi), `test/debt.spec.ts`
o'chiriladi, boshqa testlar moslanadi.

**Interfeys:**
- `subscription.ts`: `SUBSCRIPTION_DAYS = 30`; `type SubscriptionView = { until: string | null; active: boolean;
  daysLeft: number }`; `subscriptionView(until: Date | null, now = new Date()): SubscriptionView`
  (`daysLeft = ceil((until-now)/kun)`, faol bo'lmasa 0); `isSubscribed(until, now)`;
  `extendFrom(until: Date | null, now: Date): { startsAt: Date; endsAt: Date }`.
- `OwnProfileView = MasterProfileView & { subscription: SubscriptionView }` (`debt`, `payoutCard` olinadi).
- `GET /api/master/orders/available` abonement yo'q bo'lsa `[]`; `POST …/take` → 409 `SUBSCRIPTION_REQUIRED`.
- Admin nomzodlar: `debtBlocked` → `subscriptionBlocked` (kafolatda `false`); assign → 409
  `MASTER_SUBSCRIPTION_REQUIRED` («Ustaning abonementi faol emas»).
- `POST /api/admin/masters/:userId/subscription` body `{ amount }` → `{ master: AdminMasterDetail }`; noto'g'ri
  summa → 400 `SUBSCRIPTION_AMOUNT_INVALID` («Summani yozing: 0 dan 10 000 000 gacha»).
- Admin usta ko'rinishi (ro'yxat va tafsilot): `subscription: SubscriptionView`; tafsilotda
  `payments: { id, amount, startsAt, endsAt, createdAt, createdBy: string }[]` (yangisi tepada).
- `GET /api/admin/payments` → `{ payments: { id, master: Person, amount, startsAt, endsAt, createdAt }[],
  monthTotal: number }` (oxirgi 200 ta; `monthTotal` — Toshkent oyining boshidan).
  `POST /api/admin/orders/:id/fee-paid` va `parseUnpaid` olib tashlanadi.
- Admin overview: `unpaidFees` → `activeSubscriptions` (faol abonementli ustalar soni).
- Usta daromadi: `EarningOrder = { id, serviceKey, confirmedAt, workAmount, materialsAmount }`,
  `totals: { work }`.
- `confirm` endi `platformFee` yozmaydi; `auth.service` hisob o'chirishda qarz tekshiruvi olinadi.
- Xato kodlari olinadi: `DEBT_LIMIT_REACHED`, `MASTER_DEBT_LIMIT`, `FEE_NOT_APPLICABLE`;
  qo'shiladi: `SUBSCRIPTION_REQUIRED` («Abonementingiz faol emas. Yangi buyurtmalarni ko'rish uchun abonementni
  yangilang»), `MASTER_SUBSCRIPTION_REQUIRED`, `SUBSCRIPTION_AMOUNT_INVALID`.

- [ ] `test/subscription.spec.ts`: abonementsiz usta `available` → `[]`, `take` → 409 `SUBSCRIPTION_REQUIRED`;
  admin «+1 oy» (amount 100000) → `subscription.active === true`, `daysLeft === 30`, keyin `available` ko'rinadi;
  ikkinchi «+1 oy» → `endsAt` = birinchi `endsAt + 30 kun`; amount -1 / 'abc' / 10 000 001 → 400; muddati o'tgan
  ustaning `ACCEPTED` buyurtmasini `finish` qila oladi; assign abonementsiz → 409, kafolat buyurtmasi → 200;
  `GET /admin/payments` da to'lov va `monthTotal`.
- [ ] Testni ishga tushiring — FAIL.
- [ ] Migratsiya, `subscription.ts`, xizmatlar va controller'ni yozing; `flow.ts` dagi tasdiqlangan usta
  yaratuvchi yordamchi ustaga `subscribedUntil = hozir + 30 kun` qo'ysin (boshqa testlar o'zgarmasin).
- [ ] `debt.spec.ts` ni o'chiring, qolgan testlarni moslang; to'liq API testlari PASS.

### 2-vazifa: Narxsiz buyurtma va hammom xizmatlari (apps/api)

**Fayllar:** `orders/order.dto.ts`, `orders/orders.service.ts`, order view fayllari, `master/master-orders.service.ts`
(finish), `master/master.dto.ts`, yangi migratsiya `20261224090100_bath_services`; testlar.

**Interfeys:**
- Mijoz ko'rinishlari (`GET /orders`, `/orders/:id`): `priceKind`, `baseAmount`, `surcharge`, `total`, `quote`,
  `paymentMethod`, `master.payoutCard` olinadi; qo'shiladi `finalPrice: number | null` (faqat `DONE_BY_MASTER` /
  `CONFIRMED`, ya'ni usta yozgan `quoteAmount`).
- Yaratish: `paymentMethod` maydoni e'tiborga olinmaydi (yuborilsa ham xato emas); `surcharge = 0`.
- Usta ko'rinishlari (`available`, `master/orders`): narx maydonlari olinadi, `finalPrice` qoladi.
- `finish`: `amount` hamma turda majburiy (yo'q → `QUOTE_INVALID`), saqlash: `priceOrder('FIXED', amount, false)`,
  `quoteAmount`, `quoteStatus = APPROVED`.
- `PUT /master/profile` `payoutCard` ni e'tiborsiz qoldiradi; `CARD_INVALID` kodi olinadi.
- Migratsiya: `kafelBathtub`, `kafelSink`, `kafelToilet`, `kafelWallToilet`, `kafelMixer`, `kafelMirror` —
  `category = kafel`, `priceKind = ON_SITE`, `amount = NULL`, `sortOrder` mavjud kafel xizmatlaridan keyin
  (`kafelOther` oxirida qolsin: uning `sortOrder` i yangi xizmatlardan keyinga suriladi).
- `GET /api/catalog` o'zgarmaydi (admin narxlarni ichki ko'radi), lekin web narxlarni ko'rsatmaydi.

- [ ] Testlar: finish `FIXED` buyurtmada ham amountsiz → 400 `QUOTE_INVALID`; mijoz `GET /orders/:id` da `total`,
  `paymentMethod` yo'q, tasdiqdan keyin `finalPrice` = usta summasi; shoshilinch buyurtma `surcharge === 0`;
  katalogda 6 yangi kafel xizmati, `kafelOther` oxirgi.
- [ ] FAIL → yozing → to'liq API testlari PASS. 1–2-vazifa bitta commit bo'lishi mumkin.

### 3-vazifa: Sayt (apps/web)

**Fayllar:** `master/types.ts`, `master/hooks.ts`, `orders/types.ts`, `admin/hooks.ts`, `api/errors.ts`;
`components/DebtNotice.tsx` → `components/SubscriptionNotice.tsx`; `PayoutCardForm.tsx`, `PriceTag.tsx`,
`PriceBreakdown.tsx`, `QuoteSummary.tsx` va `catalog/pricing.ts` dagi mijozga narx ko'rsatuvchi qismlar o'chiriladi
yoki ishlatilmaydi; sahifalar: `OrderPage`, `OrderStatusPage`, `OrdersPage`, `CategoryPage`, `DesktopHome`,
`GuestHome`, `UrgentPage`, `MasterAvailablePage`, `MasterAvailableOrderPage`, `MasterOrderPage`, `MasterOrdersPage`,
`MasterProfilePage`, `MasterEarningsPage`, `AdminPaymentsPage`, `AdminOrderPage`, `panel/MastersPage`,
`panel/MasterDetailPage`, admin bosh sahifasi; `catalog/categories.ts` (6 yangi xizmat), `i18n/*.ts`.

- **Mijoz:** narx, «…dan», ko'rik haqi, shoshilinch +30%, jami va to'lov tanlovi yo'q. Buyurtma tugmasi oldida
  `t.order.priceNote` = «Narxni usta joyida, ishni ko'rib aytadi». Holat sahifasida `finalPrice` bo'lsa «Ish
  narxi: N so'm». Ustaning karta bloki yo'q.
- **Usta:** `SubscriptionNotice` — faol va `daysLeft > 3`: kichik qator «Abonement: 12-yanvargacha»;
  `daysLeft <= 3`: ogohlantirish; faol emas: «Abonement tugagan» bloki, matn «Yangi buyurtmalarni ko'rish uchun
  abonementni yangilang. Admin bilan bog'laning», yangi buyurtmalar ro'yxati o'rnida. `DebtNotice` turgan joylarda
  turadi. «Tugatdim» da narx maydoni hamma buyurtmada majburiy. Daromad sahifasida faqat ish narxi va material.
  Profildan to'lov kartasi formasi olinadi.
- **Admin:** ustalar jadvalida «Abonement» ustuni (`12-yan` yoki «Yo'q»); usta sahifasida abonement bloki: holat,
  «+1 oy» tugmasi → `Dialog` (summa maydoni, oxirgi to'lov summasi bilan to'ldirilgan, «Yoqish»), to'lovlar tarixi.
  «Hisob-kitob» → «Abonementlar»: shu oy jami va to'lovlar jadvali. Nomzodlarda `subscriptionBlocked` belgisi
  («Abonement yo'q»). Bosh sahifada `activeSubscriptions`. Buyurtma sahifasida to'lov usuli va ulush qatorlari yo'q.
- **Bo'lim nomi:** `kafel` → «Kafel va hammom» (6 tilda); 6 yangi xizmat nomi 6 tilda.
- **Matnlar 6 tilda:** qanday ishlaydi, buyurtma berish, ustalar uchun, biz haqimizda, yordam FAQ, shartlar,
  maxfiylik, kafolat, `feeNote` — 15%, ko'rik haqi 50 000, narxlar, naqd/karta o'rniga: mijoz uchun xizmat
  bepul, narxni usta joyida aytadi; ustalar oylik abonement to'laydi.
- [ ] Mavjud testlarni yangi xatti-harakatga moslang (debt testlari → subscription, narx assertlari olinadi), yangi:
  abonement tugagan ustada blok ko'rinadi va buyurtmalar ro'yxati yo'q; admin «+1 oy» POST yuboradi; buyurtma
  sahifasida narx yo'q, `priceNote` bor; kafel sahifasida 12 xizmat.
- [ ] `pnpm --filter web test` va `pnpm --filter web build` PASS.

### 4-vazifa: Tekshiruv va hujjatlar

- [ ] API + web testlari, build; brauzerda: mijoz buyurtmasi narxsiz, usta abonementsiz blok, admin «+1 oy».
- [ ] `docs/holat.md` (Tayyor, kod xaritasi: `subscription.ts`, `SubscriptionNotice`), `docs/sessiyalar.md`,
  `docs/loyiha-rejasi.md` dagi ulush/narx qoidalari; commit va push `main`.
