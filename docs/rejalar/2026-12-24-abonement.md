# Ustalar abonementi, narxsiz buyurtma va hammom xizmatlari

Sana: 2026-12-24. Samandar qarori (shu kuni, «ha» bilan tasdiqlangan).

## Nima uchun

Biz pulni mijozdan emas, faqat ustadan olamiz: **oylik abonement**. Mijoz saytda narx ko'rmaydi — usta kelib,
ishni ko'rib narxni o'zi aytadi. Ustalar yozgan narxlar yig'iladi; keyin shu kirim-chiqimga qarab o'z narxlarimizni
qo'yamiz. Payme/Click shartnomasi yo'q, shuning uchun to'lov tizimi ham hozircha o'chiriladi. Mijoz uchun
buyurtma qisqaradi.

## Maqsadlar

1. Abonement: usta pulni kompaniya kartasiga o'tkazadi yoki naqd beradi, admin usta sahifasida **«+1 oy»** bosadi
   (summa yoziladi, 0 = bepul oy). Muddat `max(hozir, eski muddat) + 30 kun`. Har bosish tarixda saqlanadi.
2. Abonementi yo'q yoki tugagan usta: yangi buyurtmalar ro'yxati o'rnida «Abonement tugadi» bloki va admin bilan
   bog'lanish; buyurtmani ololmaydi; admin unga belgilay olmaydi. **Mustasno:** olgan ishlarini oxirigacha
   tugatadi; kafolat chaqiruvi abonementsiz ham keladi.
3. Usta ilovasida abonement holati: «Abonement: 12-yanvargacha»; 3 kun qolganda ogohlantirish.
4. Admin: ustalar jadvalida «Abonement» ustuni (sana yoki «Yo'q»), usta sahifasida «+1 oy» va to'lovlar tarixi.
   «Hisob-kitob» sahifasi abonement to'lovlari ro'yxatiga aylanadi (kim, qachon, qancha, qaysi admin, oy jami).
5. 15% ulush va qarz chegarasi olib tashlanadi: yangi buyurtmalarda `platformFee` yozilmaydi, «To'landi»
   endpointi, `DebtNotice`, qarz bloklari yo'q.
6. Mijoz hech qayerda narx ko'rmaydi: bo'lim sahifasi, kompyuter bosh sahifasi, buyurtma sahifasi (narx, ko'rik
   haqi, shoshilinch +30%, jami), buyurtmalarim, holat sahifasi. Buyurtma oldida bitta qator: «Narxni usta joyida
   aytadi». «Shoshilinch» belgisi qoladi, qo'shimcha haqsiz.
7. To'lov usuli (naqd/karta) buyurtmadan, ustaning to'lov kartasi profildan va mijoz sahifasidan olib tashlanadi.
8. Usta «Tugatdim» da **har doim** ish narxini yozadi (majburiy) — shu narx keyin mijozga ko'rinadi (u kelishilgan
   narx) va bizning statistikamiz uchun saqlanadi. Mijoz tasdiqlashda ixtiyoriy «Jami qancha to'ladingiz?» qoladi.
9. «Kafel» bo'limi **«Kafel va hammom»** deb nomlanadi va yangi xizmatlar qo'shiladi (narxsiz, `ON_SITE`):
   vanna o'rnatish, rakovina, unitaz, osma unitaz (installyatsiya bilan), smesitel, oyna/javoncha.

## Qilinmaydi

- Onlayn to'lov, avtomatik yechish, karta raqamini saytga kiritish.
- Abonement tariflari (1/3/6 oy) — hozir faqat 30 kun.
- Bazadagi eski ustunlarni o'chirish (`platformFee`, `feePaidAt`, `paymentMethod`, `payoutCard`, narx ustunlari):
  tarix uchun qoladi, yangi kod ularga yozmaydi yoki ko'rsatmaydi.
- Admin «Xizmatlar» sahifasi: narx maydonlari ichki ma'lumot sifatida qoladi (mijozga ko'rinmaydi), keyinroq
  ko'rib chiqiladi.

## Yondashuvlar

1. **Admin qo'lda yoqadi (tanlandi).** `MasterProfile.subscribedUntil` + `SubscriptionPayment` jadvali. Oddiy,
   shartnomasiz ishlaydi, keyin onlayn to'lov shu jadvalga yozadigan qilib ulanadi.
2. Usta o'zi chek rasmini yuklaydi, admin tasdiqlaydi — ko'proq ekran va tekshiruv, hozircha kerak emas.
3. Onlayn to'lov — shartnoma yo'q.

## Texnik qarorlar (quruvchi uchun)

- Migratsiyalar (yangi, eskilari tahrirlanmaydi): `MasterProfile.subscribedUntil DateTime?`;
  `SubscriptionPayment { id, masterId → User, amount Int, days Int (30), startsAt, endsAt, createdById → User,
  createdAt }`; hammom xizmatlari `INSERT`; xizmatlar `ON_SITE` ga o'tkazilmaydi (narx ichki qoladi).
- `src/master/subscription.ts`: `isActive(until, now)`, `subscriptionView(until)` →
  `{ until: string | null, active: boolean, daysLeft: number }`. `debt.ts` o'rnini bosadi: hozir `masterDebt`
  bloklagan hamma joyda (yangi buyurtmalar, olish, admin belgilash/nomzodlar) abonement tekshiriladi. Xato kodi
  `SUBSCRIPTION_REQUIRED` (o'zbekcha: «Abonementingiz faol emas. Yangi buyurtmalarni ko'rish uchun abonementni
  yangilang»). `DEBT_LIMIT`ga oid kodlar olib tashlanadi.
- `POST /api/admin/masters/:userId/subscription { amount }` → yangi usta ko'rinishi; amount 0..10 000 000 butun.
  `GET /api/admin/payments` abonement to'lovlari ro'yxatini qaytaradi (eski ulush ro'yxati o'rniga).
  `POST /api/admin/orders/:id/fee-paid` olib tashlanadi.
- Usta `me`/profil ko'rinishida `subscription`; yangi buyurtmalar javobi abonement yo'q bo'lsa
  `{ orders: [], subscription }` va web blokni ko'rsatadi.
- Narx: buyurtma yaratilganda server katalog narxini ichki saqlashda davom etadi, lekin mijoz ko'rinishlaridan
  narx maydonlari olinadi (faqat usta yozgan yakuniy narx `DONE_BY_MASTER`/`CONFIRMED` da ko'rinadi). Shoshilinch
  qo'shimchasi 0. `finish` da `amount` hamma narx turlarida majburiy.
- Usta «Daromad» sahifasi qoladi, ulush ustunlari olinadi: faqat ish narxi va material.
- Matnlar 6 tilda: qanday ishlaydi, yordam (FAQ), ustalar uchun, shartlar, maxfiylik, kafolat — 15%, ko'rik haqi,
  narxlar va naqd/karta haqidagi gaplar abonement va «narxni usta aytadi» ga almashtiriladi.

## Quruvchiga qoldirilgan

- Ogohlantirish va bloklarning aniq joylashuvi mavjud `DebtNotice` uslubida.
- «+1 oy» oynasida summa maydoni oxirgi to'lov summasi bilan oldindan to'ldiriladi (bo'lmasa bo'sh).
