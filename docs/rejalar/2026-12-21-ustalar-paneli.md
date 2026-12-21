# Ustalar paneli — dizayn va reja (2026-12-21)

## Nima uchun

Samandar qarori: ilovada (Play Market) faqat **mijoz** ro'yxatdan o'tadi. Ustalarni jamoa o'zi topadi, shaxsan
uchrashadi va **admin** kompyuterdagi alohida saytdan ro'yxatga oladi. Sabab: har kim o'zini usta deb yozdirsa,
sifat va ishonchni nazorat qilib bo'lmaydi.

## Samandar qarorlari

| Savol | Qaror |
|---|---|
| Usta qayerda ishlaydi | Kompyuterda panel, telefonda brauzer; ilovaga ham o'sha telefon va parol bilan kiradi va usta bo'limiga tushadi |
| Admin sahifalari | Panelga faqat «Ustalar» ko'chadi; buyurtmalar, narxlar, shikoyatlar, hisob-kitob, foydalanuvchilar ilova saytida qoladi |
| Manzil | Alohida: `panel.homeservice.93-127-160-253.sslip.io` (o'z domeni bo'lsa `panel.<domen>`) |
| Parol | Tizim yaratadi, bir marta ko'rsatadi; usta birinchi kirishda o'zinikini qo'yadi |
| Yangi ustalar | Ilovada ariza shakli yo'q; ustalarni jamoa o'zi topadi |
| Ro'yxatga olishda | Uchta tekshiruv belgisi (pasport ko'rildi, mahorat tekshirildi, shartnoma imzolandi); pasport raqami va surati saqlanmaydi |
| Bo'lim va tuman | Bo'limni (elektrik/santexnik) faqat admin o'zgartiradi; tumanlarni usta o'zi |
| To'xtatish | Admin sabab bilan to'xtatadi: usta kira olmaydi, yangi buyurtma olmaydi, faol buyurtmalari `NEW` ga qaytadi; «Qayta yoqish» bilan tiklanadi |

## Yondashuvlar

1. **Bitta sayt kodi, ikki ko'rinish (tanlandi).** `apps/web` o'sha build; manzil `panel.` bilan boshlansa panel
   yo'llari va panel qobig'i (yon menyu) ishlaydi. 6 til, ranglar, komponentlar, usta sahifalari takrorlanmaydi;
   serverda nginx'ga bitta `server` bloki qo'shiladi, build skripti o'zgarmaydi.
2. Alohida `apps/panel` loyihasi — komponent va lug'atlarni umumiy paketga chiqarish kerak; hozir ortiqcha ish.
3. Shu saytning `/panel` yo'li — Samandar alohida manzil tanladi (alohida cookie, ilova bu manzilni ochmaydi).

Server o'sha NestJS + PostgreSQL, baza bitta.

## Baza (migratsiya `20261221150000_master_panel`)

- `MasterStatus` ga `SUSPENDED` qo'shiladi.
- `User.mustChangePassword Boolean @default(false)`.
- `MasterProfile.verifiedAt DateTime?`, `suspendedAt DateTime?`, `suspendReason String?`.

## Server shartnomasi

Hamma xato `{code, message}` (o'zbekcha), mavjud xato jadvallariga qo'shiladi.

**Auth**

- `POST /api/auth/register` — faqat mijoz. `role` yuborilsa va `CUSTOMER` bo'lmasa `ROLE_INVALID` (400).
- `POST /api/auth/login` — parol to'g'ri, lekin usta `SUSPENDED` bo'lsa `ACCOUNT_SUSPENDED` (403,
  «Hisobingiz vaqtincha to'xtatilgan. Qo'llab-quvvatlashga murojaat qiling»). Parol noto'g'ri bo'lsa hamon
  `BAD_CREDENTIALS`.
- `SessionUser` ga `mustChangePassword: boolean` qo'shiladi (`register`, `login`, `me` javoblarida).
- `POST /api/auth/change-password` `{currentPassword, newPassword}` → 200 `{user}` va yangi cookie
  (`sessionVersion` oshadi — boshqa qurilmalar chiqadi), `mustChangePassword = false`. Xatolar: `PASSWORD_WRONG`
  (400, «Joriy parol noto'g'ri»), `PASSWORD_SHORT`, `PASSWORD_LONG`, `PASSWORD_SAME` (400, «Yangi parol eskisidan
  farq qilsin»). Throttle bor.
- `mustChangePassword = true` bo'lgan foydalanuvchi `/api/auth/*` dan boshqa himoyalangan har qanday so'rovda
  `PASSWORD_CHANGE_REQUIRED` (403, «Avval yangi parol o'rnating») oladi.
- `POST /api/admin/users/:id/password` (mavjud) endi `mustChangePassword = true` ham qo'yadi.

**Admin — ustalar**

`AdminMasterView` ga qo'shiladi: `verifiedAt`, `suspendedAt`, `suspendReason`, `activeOrders` (son), `createdAt`.

- `GET /api/admin/masters?status=&q=` — `status`: `PENDING|APPROVED|REJECTED|SUSPENDED`, berilmasa hammasi;
  `q` — ism yoki telefon bo'yicha. Javob `{masters}`.
- `GET /api/admin/masters/:id` → `{master}`.
- `POST /api/admin/masters` `{fullName, phone, categories, districtIds, about?, checks: {passport, skill, contract}}`
  → 201 `{master, password}`. Uchala belgi `true` bo'lmasa `CHECKS_REQUIRED` (400, «Avval uchta tekshiruvni
  belgilang»). Usta `APPROVED`, `verifiedAt = now`, `appliedAt = now`, `mustChangePassword = true`. Xatolar:
  `PHONE_INVALID`, `NAME_INVALID`, `PHONE_TAKEN`, `CATEGORY_INVALID`, `DISTRICTS_INVALID`.
- `PATCH /api/admin/masters/:id` `{fullName?, categories?}` → `{master}`.
- `POST /api/admin/masters/:id/approve` `{checks}` → `APPROVED` va `verifiedAt = now` (eski arizalar va
  tekshirilmagan tasdiqlangan ustalar uchun). `SUSPENDED` ustaga 409 `MASTER_SUSPENDED`.
- `POST /api/admin/masters/:id/reject` — mavjud.
- `POST /api/admin/masters/:id/suspend` `{reason}` (3–300 belgi) — faqat `APPROVED` dan; `SUSPENDED`,
  `suspendedAt`, `suspendReason`, `sessionVersion + 1`, faol buyurtmalar (`ASSIGNED…IN_PROGRESS`) `NEW` ga,
  hodisa izohi `master-suspended`. `DONE_BY_MASTER` buyurtmalar qoladi (mijoz tasdiqlaydi).
- `POST /api/admin/masters/:id/resume` — faqat `SUSPENDED` dan `APPROVED` ga; sabab va sana tozalanadi.

**Usta**

- Profilni saqlash endi faqat `{districtIds, about}`; `categories` qabul qilinmaydi, holat o'zgarmaydi.
- Usta hujjat rasmi yuklash va o'chirish yo'llari olib tashlanadi; admin eski hujjatlarni ko'ra oladi.
- `eligibleMasterWhere` va `availableWhere` `APPROVED` ni talab qiladi — `SUSPENDED` o'zi chetda qoladi.

## Sayt

**Rejim:** `isPanelHost()` — `location.hostname` `panel.` bilan boshlansa. `panelUrl()` — `VITE_PANEL_URL` yoki
`<protokol>//panel.<host>`; `appUrl()` — `panel.` siz. Lokal: `http://panel.localhost:5190`.

**Ilova sayti (oddiy manzil)**

- Ro'yxatdan o'tishda «Mijoz / Usta» tanlovi yo'q.
- `/admin/ustalar` yo'q; admin bosh sahifasidagi «Ustalar» kartasi panelga (tashqi havola) olib boradi.
- Usta bo'limi qoladi. «Ariza» sahifasi «Ish hududi» ga aylanadi: faqat tumanlar va «o'zim haqimda».
  Bo'lim faqat ko'rsatiladi («Bo'limni admin o'zgartiradi»). Hujjat yuklash yo'q.
- `mustChangePassword` bo'lsa har qanday sahifa `/yangi-parol` ga yo'naltiradi (joriy parol, yangi parol, kuch
  chizig'i). Mijoz va usta profilida «Parolni o'zgartirish».

**Panel sayti (`panel.`)**

- `/kirish` — keng ekranda ikki ustun (chapda brend paneli, o'ngda shakl). Ro'yxatdan o'tish havolasi yo'q.
- Mijoz kirsa: «Bu sayt ustalar uchun. Mijozlar ilovadan foydalanadi» + ilovaga havola + «Chiqish».
- **Qobiq:** ≥ 1024 px da chapda yon menyu (logo, bo'limlar, pastda til, tun/kun, ism, «Chiqish»); tor ekranda
  tepada sarlavha, pastda menyu. Telefon ramkasi yo'q.
- **Admin:** `/admin/ustalar` — jadval (ism, telefon, bo'lim, tumanlar, holat, baho, faol buyurtmalar,
  tekshirilgan sana), qidiruv, holat filtri, «Yangi usta». `/admin/ustalar/yangi` — shakl + uchta tekshiruv belgisi;
  saqlangach parol bir marta ko'rsatiladi (nusxalash tugmasi, «Ustaga ayting, u birinchi kirishda o'zgartiradi»).
  `/admin/ustalar/:id` — ma'lumot, bo'limni o'zgartirish, «Yangi parol», «To'xtatish» (sabab), «Qayta yoqish»,
  eski arizani tasdiqlash (tekshiruv belgilari bilan) yoki rad etish. Yon menyuda ilova saytidagi admin
  sahifalariga havola.
- **Usta:** mavjud sahifalar (`/usta`, `/usta/buyurtmalar`, `/usta/daromad`, `/usta/profil`) panel qobig'ida;
  ro'yxatlar keng ekranda 2–3 ustunli.

## Qamrovdan tashqari

Ustani butunlay o'chirish (hisobni o'chirish o'zi qiladi), usta surati, tajriba yili, mijozga SMS, admin
sahifalarining qolganini panelga ko'chirish, ilovada usta bo'lish arizasi.

## Xavflar

- Usta raqami mijoz sifatida band bo'lsa `PHONE_TAKEN` — admin boshqa raqam so'raydi yoki mijoz hisobni o'chiradi.
- Admin ikki manzilda ikki marta kiradi (cookie alohida).
- Android ilova `panel.` manzilini ichida ochmaydi (boshqa host) — brauzerda ochiladi.

## Ish tartibi

1. Server (TDD): migratsiya, auth, admin ustalar, usta profili; `pnpm --filter api test`.
2. Sayt (TDD): rejim, ro'yxatdan o'tish, parol sahifasi, panel qobig'i, admin ustalar, usta sahifalari qobiqda,
   6 til; `pnpm --filter web test`, typecheck.
3. Birga tekshirish (brauzerda `panel.localhost`), kod va xavfsizlik ko'rigi, `pnpm check:comments`.
4. Push, serverda yangilash, nginx `panel.` bloki + certbot, hujjatlar (`holat.md`, `sessiyalar.md`,
   `play-market/data-safety.md`).
