# Tadqiqotdan chiqqan kichik g'oyalar — dizayn va reja (2026-12-21)

## Nima uchun

Raqiblar tadqiqoti (Moskva, Toshkent, Qozog'iston, jahon) ko'rsatdi: Home Service'ning zaif joylari — ulushni ishdan
keyin qarz sifatida yig'ish, chetlab o'tishga qarshi sabab yo'qligi va qilingan tekshiruvning mijozga ko'rinmasligi.
Samandar: «qolgan ishni bajarsang» — kichik, bir necha kunlik g'oyalar olinadi. Telegram xabarnoma alohida ish.

## Yondashuvlar

1. **Mavjud oqimlarga kichik qo'shimchalar (tanlandi).** Qarz chegarasi, belgi, matnlar, bitta ixtiyoriy maydon. Yangi
   tashqi xizmat, to'lov yoki rol yo'q.
2. Oldindan to'ldiriladigan usta balansi (Click/Payme) — to'g'riroq, lekin to'lov shartnomasi va huquqiy tekshiruv
   kerak; keyingi bosqich.
3. Hech narsa qilmay, avval haqiqiy buyurtmalarda o'lchash — o'lchash uchun ham «qancha to'ladingiz» maydoni kerak.

## Qarorlar (Samandar tuzatishi mumkin)

| Narsa | Qaror | Sabab |
|---|---|---|
| Qarz chegarasi | 300 000 so'm, `.env` da `MASTER_DEBT_LIMIT` | Taxminan 10–20 buyurtmaning ulushi; yumshoq boshlash |
| Ogohlantirish | Chegaraning 70% idan boshlab usta sahifasida | Bloklashdan oldin xabar berish |
| Chegaradan oshsa | Usta yangi buyurtmani ko'rmaydi va ololmaydi, admin belgilay olmaydi | Admin «To'landi» bossa o'zi ochiladi |
| Oshgan usta nima qila oladi | Olgan buyurtmalarini tugatadi; kafolat chaqiruvi unga boradi | Mijoz jabr ko'rmasin |
| «Shaxsan tekshirilgan» | `verifiedAt` bor usta uchun; surat yo'q | Samandar ro'yxatga olishda suratni tanlamagan |
| Kafolat matni | «Faqat ilova orqali berilgan buyurtmadagi ish uchun» | Chetlab o'tmaslikka sabab |
| Ko'rik haqi | O'zgarmaydi (smeta tasdiqlansa alohida olinmaydi) — faqat matn | Kod allaqachon shunday |
| «Jami qancha to'ladingiz?» | Tasdiqlashda ixtiyoriy maydon; admin buyurtmada ko'radi | Joyida narx oshirish va chetdagi ishni o'lchash |

## Baza (migratsiya `20261221180000_paid_amount`)

`Order.paidAmount Int?`.

## Server shartnomasi

- `MASTER_DEBT_LIMIT` — musbat butun son; yo'q yoki noto'g'ri bo'lsa 300000.
- Qarz = ustaning `CONFIRMED`, `platformFee > 0`, `feePaidAt = null` buyurtmalari ulushi yig'indisi
  (`UNPAID_FEE_WHERE`). `blocked = amount >= limit`.
- `GET /api/master/profile` → `profile.debt = { amount, limit, blocked }`.
- `GET /api/master/orders/available` → `blocked` bo'lsa `{ orders: [] }`.
- Yangi buyurtma tafsiloti va olish (`blocked` bo'lsa) → 409 `DEBT_LIMIT_REACHED`
  («Platforma ulushi bo'yicha qarzingiz chegaradan oshdi. To'lagach yangi buyurtmalar ochiladi»). Tekshiruv usta
  profili qulflangandan keyin, tranzaksiya ichida.
- `GET /api/admin/orders/:id/candidates` → har nomzodda `debtBlocked: boolean`.
- `POST /api/admin/orders/:id/assign` → usta `blocked` bo'lsa 409 `MASTER_DEBT_LIMIT` («Ustaning platforma oldidagi
  qarzi chegaradan oshgan»). Kafolat chaqiruvini asl ustaga belgilash o'zgarmaydi.
- `GET /api/admin/payments` → har usta yozuvida `limit: number`, `blocked: boolean`.
- Mijoz buyurtma ko'rinishi: `master = { fullName, phone, verified }` (`verified` — usta profilida `verifiedAt` bor).
- `POST /api/orders/:id/confirm` ixtiyoriy tana `{ paidAmount }`: butun son, 0…100 000 000; yo'q yoki `null` —
  saqlanmaydi; noto'g'ri — 400 `PAID_AMOUNT_INVALID` («To'lagan summani to'g'ri kiriting»). Mijoz va admin buyurtma
  tafsilotida `paidAmount: number | null`.

## Sayt

- Usta bosh sahifasi: qarz 70% dan oshsa sariq ogohlantirish («Platforma ulushi: X so'm to'lanmagan. Y so'mga yetsa
  yangi buyurtmalar to'xtaydi»), chegaradan oshsa qizil («Yangi buyurtmalar to'lagandan keyin ochiladi») va aloqa
  kontaktlari. «Daromad» sahifasida chegara qatori.
- Admin: buyurtmada nomzodlar ro'yxatida qarzi oshgan usta tanlanmaydi («Qarzi chegaradan oshgan»); «Hisob-kitob»da
  usta yonida belgi; buyurtma sahifasida «Mijoz to'lagan: X» va kutilganidan (jami + material) ko'p bo'lsa ogohlantirish.
- Mijoz buyurtma sahifasi: usta ismi yonida «Shaxsan tekshirilgan» belgisi (izoh: pasporti ko'rilgan, mahorati
  tekshirilgan, shartnoma imzolangan); tasdiqlash oynasida ixtiyoriy «Jami qancha to'ladingiz?» maydoni.
- Matnlar (6 til): kafolat — yordam, shartlar va kafolat bloki; ko'rik — buyurtma berish va yordam («Ishni
  qildirsangiz, ko'rik haqi alohida olinmaydi»).

## Qamrovdan tashqari

Telegram xabarnoma, oldindan balans va onlayn to'lov, belgilangan narxli buyurtmaga qo'shimcha ish qo'shish, material
cheki rasmi, usta surati, xizmat hududini toraytirish (bu qaror, kod emas).
