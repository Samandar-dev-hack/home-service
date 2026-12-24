# Kafel bo'limi — reja va natija (2026-12-23)

## Nima uchun

Elektrik va santexnikdan keyin uyda eng ko'p so'raladigan mayda ish — kafel: singan plitka, eski choklar,
vanna atrofidagi qoraygan germetik. Bu ishlar qisqa (bir tashrif), narxi oldindan aytiladi va ustalar bozorida
yetarli. Shuning uchun uchinchi bo'lim «Kafel» qo'shildi. Katta ta'mir (butun xona, 4 m² dan ortiq) hozircha
«Boshqa — usta ko'rib aytadi» orqali smeta bilan o'tadi.

## Narxlar (Samandar tasdiqladi)

Faqat ustaning ish haqi, material alohida, Toshkent.

| Kalit          | Xizmat                                       | Narx turi              | Narx, so'm |
| -------------- | -------------------------------------------- | ---------------------- | ---------- |
| `kafelSealant` | Vanna/dush germetigini almashtirish          | aniq                   | 150 000    |
| `kafelReplace` | Singan kafelni almashtirish (3 donagacha)    | dan                    | 200 000    |
| `kafelGrout`   | Choklarni yangilash (zatirka, ~3 m² gacha)   | dan                    | 200 000    |
| `kafelBath`    | Vanna ekranini kafel bilan qoplash           | dan                    | 450 000    |
| `kafelLay`     | Kafel yotqizish (devor yoki pol, 4 m² gacha) | dan                    | 550 000    |
| `kafelOther`   | Boshqa — usta ko'rib aytadi                  | joyida (ko'rik 50 000) | —          |

Manba: Toshkent narxlari: OLX, Barakasaray, Service-eco, Ustabor, 2026-12.

## Nima o'zgardi

**Server (`apps/api`)**

- `schema.prisma`: `enum ServiceCategory` ga `kafel` qo'shildi.
- Ikki yangi migratsiya. PostgreSQL yangi enum qiymatini uni qo'shgan tranzaksiyada ishlata olmaydi, shuning uchun:
  `20261223090000_kafel_category` — `ALTER TYPE ... ADD VALUE 'kafel'`; `20261223090100_kafel_services` — 6 xizmat
  (`sortOrder` 13–18, santexnikdan keyin).
- `master.dto.ts`: `CATEGORIES` ga `kafel` — admin ustani kafel bo'limi bilan ro'yxatga oladi va o'zgartiradi.

**Sayt (`apps/web`)**

- `catalog/categories.ts`: `CategorySlug`, `categories`, `isCategorySlug` — `kafel`. Shu ro'yxatdan o'qiydigan hamma
  joy (bosh sahifa kartalari, mehmon sahifasi, salom sahifasi, admin narxlar sahifasi, paneldagi bo'lim tanlash,
  usta va buyurtma sahifalari) Kafelni o'zi ko'rsatadi.
- `CategoryIcon`: kafel uchun 2×2 plitka belgisi; `CategoryCards`: kafel kartasining rangi.
- `Welcome`: bo'lim tugmalari 3 ustunda.
- 6 til lug'atida bo'lim nomi, izohi va 6 xizmat nomi.
- Bo'lim sahifasi: `/mijoz/xizmat/kafel`.

**Testlar**

- API: katalog 18 xizmatni narxlari bilan qaytaradi; admin ustani `kafel` bo'limi bilan ro'yxatga oladi;
  `kafelLay` buyurtmasi 550 000 dan narx bilan yaratiladi.
- Sayt: bosh sahifada Kafel kartasi, `/mijoz/xizmat/kafel` da 6 xizmat va narxlar, xizmat bosilganda buyurtma sahifasi.

## Qoldirilganlar

- Ma'lumot sahifalaridagi «elektrik va santexnik» matnlari (maxfiylik siyosati, shartlar, panel kirish sahifasi,
  mehmon sarlavhasi) o'zgartirilmadi — ularni yangilash alohida matn ishi.
- Kafel ustalarini topish va ro'yxatga olish — jamoa ishi.
