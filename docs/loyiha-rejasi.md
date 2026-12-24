# Home Service — loyiha rejasi

> **Holati: Samandar 2026-12-15 da tasdiqladi.**
> «Taklif» deb belgilangan joylar Claude taklif qilgan va Samandar shu tasdiq bilan qabul qilgan qarorlar.
> 10-bo'limdagi savollar hali ochiq. Ish rejalari: `docs/rejalar/`.

## 1. Bu nima va nima uchun

Home Service — uyida elektr bilan muammo chiqqan odam (mijoz) va tekshirilgan elektrik (usta) uchrashadigan sayt.
Mijoz muammosini yozadi va rasmini yuboradi, yaqin usta buyurtmani o'zi oladi, usta keladi va ishni bajaradi, mijoz
tasdiqlaydi va baho qo'yadi.

Birinchi versiya Toshkent shahrida, kam sonli usta bilan ishlaydigan haqiqiy xizmat sifatida rejalashtirilgan.

**Katta maqsad (Samandar, 2026-12-15):** xizmat keyinchalik Markaziy Osiyo shaharlariga chiqadi, besh tilda ishlaydi
(o'zbek, qozoq, qirg'iz, tojik va yana bitta), elektrdan tashqari santexnika va boshqa turlarni, oddiy mijozdan
tashqari shirkat va tashkilotlarni qamraydi, sayt va mobil ilova ko'rinishida bo'ladi. Birinchi versiya bularni
qurmaydi, lekin poydevor shularga tayyor bo'ladi (2-bo'limdagi «Poydevor» qatorlari). Tartib va muddat —
`yol-xaritasi.md`.

## 2. Qarorlar

| Mavzu | Qaror | Kim |
|---|---|---|
| Nomi | Home Service | Samandar qarori |
| Ko'rinishi | Yorqin ko'k va sariq, logo: uy ichida chaqmoq (`dizayn/` papkasi) | Samandar qarori |
| Server tili | Node.js | Samandar qarori |
| Obuna | **Ustalar oylik abonementi** (2026-12-24): faqat ustadan pul olinadi, 30 kun; oyiga **69 000 so'm**; admin pulni olib «+1 oy» bosadi. Abonementsiz usta yangi buyurtmalarni ko'rmaydi (olgan ishini tugatadi, kafolat chaqiruvi keladi). Reja `docs/rejalar/2026-12-24-abonement.md` | Samandar qarori |
| Xizmatlar | Birinchi versiyada elektr va santexnika (2026-12-15) | Samandar qarori |
| Rollar | Mijoz, usta, admin | Topshiriqdan |
| Narx | **Katalog narxi mijozga taxminiy narx sifatida ko'rinadi** (2026-12-24, Samandar: «narxlarini qaytarib qo'ysang»): bo'lim sahifalari va buyurtma sahifasida «60 000 so'm», «150 000 so'mdan» yoki «Usta ko'rib aytadi». Yakuniy narxni usta joyida ishni ko'rib aytadi va «Tugatdim» da yozadi; shoshilinch qo'shimchasi va ko'rik haqi ko'rsatilmaydi. Ustalar yozgan narxlar yig'iladi, keyin katalog narxlari shu kirim-chiqimga qarab yangilanadi | Samandar qarori |
| To'lov | Onlayn to'lov yo'q. Mijoz ustaga o'zi kelishgan usulda to'laydi; naqd/karta tanlovi olib tashlandi (2026-12-24) | Samandar qarori |
| Platforma daromadi | Faqat ustalar abonementi. 15% ulush va qarz chegarasi 2026-12-24 da olib tashlandi | Samandar qarori |
| Usta belgilash | **Usta o'zi tanlaydi** (2026-12-16): yangi buyurtmalarni o'z bo'limi va tumanlari bo'yicha, masofasi bilan ko'radi va birinchi qabul qilgan oladi; hech kim olmasa admin qo'lda belgilaydi | Samandar qarori |
| Qamrov | Toshkent shahri, tumanlar ro'yxati bilan | Samandar qarori |
| Til | 6 til: o'zbek (asosiy), qozoq, qirg'iz, tojik, rus, ingliz — bayroqli til tugmasi; tun/kun ko'rinishi (2026-12-15) | Samandar qarori |
| Poydevor: til | Saytdagi hamma matn tarjima faylida turadi; xato javobida o'zgarmas `code` bor | Taklif |
| Poydevor: hudud | Bazada davlat → shahar → tuman; telefon xalqaro ko'rinishda saqlanadi | Taklif |
| Poydevor: xizmat | Xizmatlar turkumlarga bo'linadi, usta o'z turkumlarini belgilaydi; hozir faqat «Elektr» yoqilgan | Taklif |
| Poydevor: ilova | Sayt telefonga o'rnatiladigan qilib quriladi; server mobil ilovaga ham xizmat qila oladi | Taklif |

## 3. Birinchi versiyaga kiradi

**Mijoz**
- Ro'yxatdan o'tadi va kiradi.
- Xizmatni tanlaydi, narxini ko'radi, manzil va vaqtni tanlaydi. Muammo tavsifi va rasm so'ralmaydi (Samandar qarori,
  2026-12-17). Manzil: tuman, ko'cha, uy raqami (xonadon va mo'ljal yo'q); aloqa telefoni avtomatik mijozning raqami,
  o'zgartirsa bo'ladi — usta shu raqamga qo'ng'iroq qiladi.
- Vaqt: «Tezroq» yoki kun — bir hafta oldinga: Bugun, Ertaga, keyin hafta kuni nomi bilan («Shanba, 19-dek»;
  Samandar qarori, 2026-12-17) — va 2 soatlik oraliq, kecha-kunduzning istalgan soati (00:00–02:00 …
  22:00–24:00); bugunning o'tgan oraliqlari ko'rinmaydi. Shoshilinch buyurtma doim «Tezroq». Vaqt Toshkent soati
  bo'yicha (Samandar qarori, 2026-12-17). Usta yangi buyurtmalar ro'yxatida ham shu vaqtni ko'radi.
- Buyurtma holatini kuzatadi, usta ismini ko'radi, ustaga qo'ng'iroq qiladi.
- Ish tugaganini tasdiqlaydi, baho va izoh qoldiradi.
- 30 kun ichida shu ish bo'yicha kafolat chaqiruvini bepul beradi (muddat — Samandar qarori, 2026-12-16).

**Usta**
- O'zi ro'yxatdan o'tmaydi (Samandar qarori, 2026-12-21): jamoa ustani topadi, shaxsan uchrashadi va admin uni
  ustalar panelidan ro'yxatga oladi. Usta birinchi kirishda o'z parolini qo'yadi; ishlaydigan tumanlarini o'zi,
  bo'limini faqat admin o'zgartiradi. Ilovaga ham, panelga ham shu telefon va parol bilan kiradi.
- O'ziga belgilangan buyurtmani qabul qiladi yoki rad etadi.
- Holatni o'zgartiradi: «Yo'ldaman», «Boshladim», «Tugatdim».
- Ish hisoboti: oldin va keyin rasm, ishlatilgan material va narxi.
- Katta ishga smeta yozadi; mijoz tasdiqlamaguncha ish boshlanmaydi.
- Bajarilgan ishlari va daromadini ko'radi.

**Admin**
- Ustalarni panelda (`panel.` manzili) ro'yxatga oladi: uchta tekshiruv belgisi (pasport ko'rildi, mahorat
  tekshirildi, shartnoma imzolandi); yangi parol beradi; sabab bilan to'xtatadi va qayta yoqadi.
- Hech kim olmagan buyurtmani ko'radi va kerak bo'lsa ustaga qo'lda belgilaydi.
- Xizmatlar va narxlar ro'yxatini boshqaradi.
- To'lovni belgilaydi, ustalarning platformaga qarzini ko'radi.
- Shikoyat va past baholarni ko'radi.

## 4. Birinchi versiyaga kirmaydi

- Obuna va tariflar.
- Click, Payme va boshqa onlayn to'lov.
- Ustani avtomatik taqsimlash, xaritada ustaning joylashuvi.
- Konditsioner, maishiy texnika va boshqa xizmat turlari (santexnika 2026-12-15 dan birinchi versiyada).
- Mobil ilova (sayt telefonda to'liq ishlaydi).
- Internetsiz ishlash.

## 5. Buyurtma holatlari

```
Yangi → Usta qabul qildi → Usta yo'lda → Ish bajarilmoqda → Usta tugatdi → Mijoz tasdiqladi
        ↘ (hech kim olmasa) admin belgiladi → Usta belgilandi → Usta qabul qildi → …
```

- Yangi buyurtmani tasdiqlangan, shu bo'lim (elektr/santexnika) ustasi o'z tumanlarida ko'radi; ro'yxat masofa bo'yicha
  (yaqini tepada). Ikki usta bir vaqtda bossa ham buyurtmani faqat bittasi oladi, ikkinchisiga «Buyurtmani boshqa usta
  oldi» chiqadi.
- Usta olgan buyurtmadan voz kechsa (sabab bilan, usta yo'lga chiqmaguncha), buyurtma «Yangi» ga qaytadi va boshqa
  ustalarga yana ko'rinadi.
- Yangi buyurtmani 15 daqiqada hech kim olmasa, admin ogohlantirish ko'radi va ustani qo'lda belgilashi mumkin;
  belgilangan usta qabul qiladi yoki rad etadi.
- «Bekor qilindi» holatiga faqat sabab bilan o'tiladi. Usta yo'lga chiqqandan keyin mijoz o'zi bekor qila olmaydi,
  adminga murojaat qiladi.
- Har holat o'zgarishi tarixga yoziladi: kim, qachon.

## 6. Qoidalar

- Usta mijoz telefonini faqat buyurtmani qabul qilgandan keyin ko'radi (admin belgilagan buyurtmada ham — «Qabul
  qilaman» bosilguncha manzil va telefon yashirin).
- **Admin belgilashi** (2026-12-17): admin faqat yangi buyurtmani, bo'limi va tumani mos, faol buyurtmalari 3 tadan
  kam ustaga belgilaydi; usta qabul qiladi yoki rad etadi (buyurtma yana yangi bo'ladi). Admin buyurtmani
  tasdiqlangan va bekor qilinganidan boshqa har qanday bosqichda sabab bilan bekor qila oladi.
- **Parolni tiklash** (2026-12-17): admin foydalanuvchiga tasodifiy 10 belgili yangi parol beradi (bir marta
  ko'rinadi, telefonda aytiladi), eski sessiyalar chiqib ketadi; admin hisobi bu yo'l bilan tiklanmaydi.
- Usta hujjatlarini faqat admin ko'radi.
- Material har doim alohida to'lanadi va hisobotda ko'rinadi.
- Xavfli holatda («hid kelyapti», «uchqun chiqyapti») mijozga darrov yozuv chiqadi: avtomatni o'chiring.
- **2026-12-24 dan:** shoshilinch buyurtmaga qo'shimcha haq va ko'rik haqi mijozga ko'rsatilmaydi va qo'shilmaydi
  (narxni usta aytadi). Quyidagi ikki band tarix uchun.
- **Shoshilinch chaqiruv** (2026-12-16, Samandar): alohida tugma; buyurtma navbatda birinchi turadi, narxiga **+30%**
  ustama qo'shiladi (Samandar qarori, 2026-12-16). Mijoz ustamani buyurtmadan oldin ko'radi: «60 000 + 18 000 = 78 000
  so'm». «Boshqa muammo»da ko'rik narxiga ham qo'llanadi (50 000 → 65 000). Material ustamaga kirmaydi.
- **Ko'rik narxi** (2026-12-16, Samandar): narxi belgilanmagan «Boshqa muammo» uchun usta kelib ko'rishi 50 000 so'm;
  ish bajarilsa, bu summa ish narxidan ayiriladi.
- **Usta manzilni ko'radi** (2026-12-16, Samandar): buyurtmada xaritadagi nuqta saqlanadi; usta qabul qilishdan oldin
  tuman va o'ziga masofani, qabul qilgandan keyin to'liq manzil va Yandex Xaritadagi yo'nalishni ko'radi (mijoz
  telefoni kabi aniq manzil ham faqat qabul qilgandan keyin).
- **Usta kelish vaqti**: usta «Yo'ldaman» bosganda taxminiy daqiqani kiritadi, mijoz holat sahifasida ko'radi.
- Saytda ishonch uchun faqat **haqiqiy** raqamlar ko'rsatiladi (buyurtmalar soni, o'rtacha kelish vaqti) — o'ylab
  topilgan raqam qo'yilmaydi.
- Butun sayt o'zbek tilida, lotin yozuvida.
- Avval telefon uchun chiziladi.

## 7. Ma'lumotlar

| Jadval | Nima saqlaydi |
|---|---|
| `users` | Telefon, parol, ism, rol (mijoz, usta, admin) |
| `master_profiles` | Usta holati (kutilmoqda, tasdiqlangan, rad etilgan), tajriba, o'rtacha baho |
| `master_documents` | Usta yuborgan hujjat fayllari |
| `countries`, `cities` | Davlat (telefon kodi, pul birligi) va shahar; hozir bitta qator: O'zbekiston, Toshkent |
| `districts` | Shahar tumanlari |
| `service_categories` | Xizmat turkumlari (Elektr, keyin Santexnika); `master_categories` — usta qaysi turkumda ishlaydi |
| `master_districts` | Qaysi usta qaysi tumanda ishlaydi |
| `services` | Xizmat nomi, narxi, faolligi |
| `addresses` | Mijoz manzillari |
| `orders` | Buyurtma: mijoz, xizmat, manzil, tavsif, holat, usta, narx, to'langan-to'lanmagani |
| `order_images` | Muammo rasmi, oldin va keyin rasmlari |
| `order_events` | Holat o'zgarishlari tarixi |
| `order_materials` | Ishlatilgan material va narxi |
| `estimates` | Katta ish uchun smeta va mijozning javobi |
| `reviews` | Baho va izoh |
| `notifications` | Bildirishnomalar |
| `master_settlements` | Ustaning platformaga to'lovlari |

Topshiriqdagi `roles` jadvali olib tashlandi (uch rol o'zgarmaydi). `subscriptions`, `plans` va `payments`
keyingi bosqichga qoldirildi.

## 8. Qanday quriladi

Uch yo'l ko'rib chiqildi:

1. **NestJS va React, bitta papkada ikki ilova.** Tokzor shunday qurilgan, tuzilishi tanish. Rollar, ruxsatlar va
   rasm yuklash uchun tayyor yechimlari bor. Kamchiligi: boshlang'ich sozlash ko'proq.
2. **Next.js, bitta ilova.** Boshlash tez, ochiq sahifalar qidiruvda yaxshi chiqadi. Kamchiligi: yangi tuzilish,
   mobil ilova qo'shilsa serverni ajratish kerak bo'ladi.
3. **Express va React.** Eng sodda. Kamchiligi: rollar va tekshiruvlar qo'lda yoziladi, loyiha kattalashganda
   tartibsizlashadi.

**Tanlov: 1-yo'l.**

- Server: NestJS, Prisma, PostgreSQL, JWT.
- Sayt: React, Vite, Tailwind.
- Papka: `apps/api` va `apps/web`, pnpm.
- Rasmlar: boshida serverdagi papkada, keyin fayl saqlash xizmatiga ko'chiriladi.

## 9. Ish tartibi

| Bosqich | Nima quriladi | Tugaganini qanday bilamiz |
|---|---|---|
| 0 | Papka, repo, baza, ro'yxatdan o'tish va kirish | Uch rol bilan kirish mumkin, har biri o'z sahifasini ko'radi |
| 1 | Mijoz: buyurtma berish va holat sahifasi | Mijoz rasm bilan buyurtma beradi va uni ro'yxatda ko'radi |
| 2 | Admin: buyurtmalar, olinmagan buyurtmani qo'lda belgilash, ustalarni tasdiqlash, xizmat va narxlar | Admin ustani tasdiqlaydi; 15 daqiqada olinmagan buyurtmani belgilay oladi |
| 3 | Usta: buyurtmalar, qabul yoki rad, holatlar, ish hisoboti, smeta | Usta buyurtmani boshidan oxirigacha olib boradi |
| 4 | Yakun: mijoz tasdig'i, baho, kafolat chaqiruvi, foiz hisobi | Bitta buyurtma to'liq yopiladi va ustaning qarzi ko'rinadi |
| 5 | Sinov va serverga chiqarish | Uch rol bilan to'liq sinov o'tadi |

**Keyingi bosqichlar:** Telegram bot orqali xabarlar, onlayn to'lov, obuna, avtomatik taqsimlash, boshqa xizmat turlari.

## 10. Ochiq savollar

1. Platforma foizi necha foiz?
2. Xizmatlar ro'yxati va narxlari (Toshkent uchun dastlabki ro'yxatni Samandar tuzadi).
3. Usta haqi: mijoz to'lagan summadan foiz ayirilgani yetarlimi yoki baho uchun bonus ham bo'ladimi?

Hal bo'lganlar: shahar — Toshkent; tillar — 6 ta, beshinchisi rus, oltinchisi ingliz (2026-12-15); kirish usuli — telefon va parol (0-bosqich rejasi shu bilan tasdiqlangan).

## 11. Dizayn

- Qoralamalar: `dizayn/brend.html`, `dizayn/bosh-sahifa.html`, `dizayn/buyurtma-holati.html`, `dizayn/logo-3d.html`.
- Logo fayllari: `dizayn/logo/`.
- Ranglar: yorqin ko'k `#1A56FF`, sariq `#FFD60A`, matn `#0B1B3F`, fon `#F2F6FF`, holat yashili `#17754A`.
- Shriftlar: sarlavha Space Grotesk, matn Inter.
- Tahrirlanadigan nusxa: https://claude.ai/artifact/BbaPLAHTfKCp5shLHYZA6E
