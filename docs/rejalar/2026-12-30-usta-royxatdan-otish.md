# Usta o'zi ro'yxatdan o'tadi va Eshik bo'limi — reja (2026-12-30)

## Nima uchun

Samandar qarori (2026-12-30): ustalarni admin ro'yxatga olmaydi, usta ilovadan (telefon, mobil ilova yoki sayt)
o'zi ro'yxatdan o'tadi. Admin arizani ko'rib tasdiqlaydi yoki rad etadi. Bu 2026-12-21 dagi «faqat mijoz ro'yxatdan
o'tadi, ustani admin qo'shadi» qarorini almashtiradi. Admin paneldagi «Yangi usta» tugmasi yashiriladi (kod qoladi).

Shu bilan to'rtinchi bo'lim — **Eshik** (eshiksoz usta) qo'shiladi.

## Usta qadamlari

1. **Ro'yxatdan o'tish** (`/royxatdan-otish`, tepada «Mijoz / Usta» tanlovi; `?rol=usta` bilan usta tanlangan holda
   ochiladi): ism-familiya, telefon, parol. Hisob `MASTER`, profil `PENDING`, ariza hali yuborilmagan
   (`appliedAt = null`).
2. **Bo'lim** (`/usta` — ariza yuborilmaguncha ariza ustasi ochiladi): Elektrik, Santexnik, Kafel va hammom, Eshik;
   bir nechtasini tanlash mumkin.
3. **Yashash joyi va ish joyi**: yashaydigan tumani va manzili (ko'cha, uy), qaysi tumanlarda ishlaydi (1–12),
   o'zi haqida (tajriba, ixtiyoriy). «Arizani yuborish» → `PUT /api/master/application`, `appliedAt = now`.
4. Ariza yuborilgach: «Arizangiz ko'rib chiqilmoqda» sahifasi (buyurtmalar yopiq). Rad etilsa — rad sahifasi,
   arizani qayta to'ldirib yuborishi mumkin (holat yana `PENDING`).

Bo'limni ariza yuborilguncha usta o'zi tanlaydi; tasdiqlangandan keyin faqat admin o'zgartiradi (avvalgidek).

## Server (`apps/api`)

- `schema.prisma`: `ServiceCategory` ga `eshik`; `MasterProfile` ga `homeDistrictId Int?` (→ `District`) va
  `homeAddress String?`. Migratsiyalar: `20261230090000_eshik_category` (enum), `20261230090100_eshik_services`,
  `20261230090200_master_home`.
- `auth.dto.ts`: `role` — `CUSTOMER` yoki `MASTER`. `auth.service.ts register`: `MASTER` bo'lsa `MasterProfile`
  (`PENDING`, bo'limsiz) bilan yaratiladi.
- `master.dto.ts parseApplication`: `categories`, `homeDistrictId`, `homeAddress` (3–200), `districtIds`, `about`.
  `MasterProfileService.apply`: faqat `PENDING` yoki `REJECTED` holatda; `REJECTED` → `PENDING`.
  Tasdiqlangan usta yuborsa `APPLICATION_CLOSED` (409).
- Profil ko'rinishlarida `homeDistrictId`, `homeAddress`. Admin ariza yuborilmagan ustani tasdiqlay olmaydi
  (`APPLICATION_INCOMPLETE`).

## Eshik narxlari

Faqat ish haqi, material alohida, Toshkent, taxminiy bozor narxi; admin «Xizmatlar» sahifasida o'zgartiradi.

| Kalit           | Xizmat                                               | Narx turi | Narx, so'm |
| --------------- | ---------------------------------------------------- | --------- | ---------- |
| `eshikLock`     | Qulf yoki serdsevinani almashtirish                  | aniq      | 100 000    |
| `eshikAdjust`   | Eshikni sozlash (qiyshaygan, yopilmaydi, g'ichirlaydi) | dan     | 80 000     |
| `eshikCloser`   | Dovodchik o'rnatish                                  | aniq      | 150 000    |
| `eshikInterior` | Ichki eshik o'rnatish (1 dona, tayyor eshik)         | dan       | 300 000    |
| `eshikEntrance` | Kirish (metall) eshik o'rnatish                      | dan       | 500 000    |
| `eshikOther`    | Boshqa — usta ko'rib aytadi                          | joyida    | —          |

## Sayt (`apps/web`)

- `Register`: «Mijoz / Usta» tanlovi; usta ro'yxatdan o'tgach `/usta` ga.
- `MasterHome`: `PENDING` va `appliedAt = null` (yoki `REJECTED`) → `MasterApplyWizard` (2 qadam: bo'lim, joy).
- Panel (`panel.`) kirish sahifasida «Ro'yxatdan o'tish» havolasi.
- Admin: «Yangi usta» tugmasi yashirin; usta sahifasida yashash joyi; ariza yuborilmagan ustada «Ariza to'ldirilmagan».
- Eshik: `categories.ts`, belgi, karta rangi, 6 til.
- Matnlar 6 tilda: «ustalarni admin shaxsan ro'yxatga oladi» degan joylar yangilanadi.

## Tekshiruv

API testlari: usta ro'yxatdan o'tadi, ariza yuboradi, tasdiqlanmaguncha buyurtma ko'rmaydi, admin tasdiqlaydi;
eshik xizmatlari katalogda. Sayt testlari: ro'yxatda usta tanlovi, ariza ustasi 2 qadam. Lokal saytda qo'lda.

## Natija

Qilindi, rejadagidek. API 393 test, web 550 test o'tdi. Lokal saytda usta ro'yxatdan o'tib, Eshik bo'limi va
tumanlar bilan ariza yubordi, «Arizangiz ko'rib chiqilmoqda» chiqdi. Eshik narxlari Samandar bilan hali
aniq kelishilmagan — taxminiy, admin «Xizmatlar» sahifasida o'zgartiradi.

Qo'shimcha (Samandar, 2026-12-30): yashash joyi butun O'zbekiston bo'yicha — avval viloyat, keyin tuman yoki shahar.
Ro'yxat API ichida (catalog/regions.ts, GET /api/regions), bazada slug sifatida saqlanadi (homeRegion, homeDistrict).
