# Admin: buyurtmalar va foydalanuvchilar ro'yxati — dizayn va ish rejasi (2026-12-23)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admin «Buyurtmalar» sahifasida 10 ta holat tugmasi o'rniga 5 guruh tab va sonlar, «Foydalanuvchilar»da jonli
qidiruv, rol tablari va kompyuterda jadval.

**Architecture:** Server ro'yxat javobiga `counts` qo'shadi va guruh/rol bo'yicha filtrlaydi (eski `status`/`waiting`
parametrlari ishlayveradi). Sayt bitta umumiy `FilterTabs` komponenti bilan tab chizadi; ro'yxat elementi telefonda
kartochka, `lg:` da jadval qatori (bitta markup, faqat CSS).

**Tech Stack:** NestJS 11 + Prisma 6 (Jest), React 19 + Tailwind 4 + TanStack Query 5 (vitest).

**Spec:** maket https://claude.ai/artifact/SpwjvtE4wuEwoHeVCWdZT8 (Samandar tasdiqladi, 2026-12-23).

## Nima uchun

Samandar skrinshotlari: buyurtmalar filtri 10 ta tugma, ikki qatorga tushadi, qaysi muhimligi bilinmaydi;
foydalanuvchilar qidiruvida tugma butun qatorni egallab, qidiruv qutisi siqilib qolgan (`Button` ning `w-full` i
`w-auto` dan ustun). Admin bo'limi ish joyi: tez ko'rinish va jadval kerak.

## Yondashuvlar

1. **5 guruh tab + sonlar (tanlandi).** Kutayotganlar, Yangi, Jarayonda, Yakunlangan, Bekor qilingan, Hammasi. Aniq
   holat qatordagi belgida qoladi.
2. 3 asosiy tugma + aniq holat ochiladigan ro'yxati — har safar ro'yxatni ochish kerak.

Foydalanuvchilarda: jonli qidiruv (tugmasiz) va rol tablari; adminlar ro'yxatda yo'q (server faqat mijoz va ustani
beradi), shuning uchun «Adminlar» tabi yo'q.

## Global Constraints

- Kodda izoh yo'q. Yangi matn 6 lug'atda (`uz, kk, ky, tg, ru, en`), kalitlar bir xil.
- Ranglar faqat tokenlar (`bg-brand`, `text-brand-ink`, `bg-brand-tint`, `text-error`, `bg-error/10`, `border-line`,
  `text-muted`, `bg-surface`, `text-ink`).
- Kompyuter chegarasi `lg` (1024 px), faqat CSS; telefonda kartochkalar.
- Guruhlar: `waiting` = `NEW` va `waitCutoff` dan eski; `new` = hamma `NEW` (kutayotganlar tepada);
  `active` = `ASSIGNED, ACCEPTED, ON_THE_WAY, IN_PROGRESS, DONE_BY_MASTER`; `done` = `CONFIRMED`; `cancelled` = `CANCELLED`.
- Qidiruv kechikishi 300 ms; Enter darhol qidiradi.
- Formatlash: `pnpm dlx prettier@3.6.2 --single-quote --print-width 110 --write <fayllar>`.

## Review Focus

- Qidiruv yozilayotganda har harfga so'rov ketmasligi (300 ms) va eski javob yangisini bosib ketmasligi (queryKey).
- Sonlar qidiruvga mos (foydalanuvchilar) va tab almashganda o'zgarmasligi (sonlar filtrdan mustaqil).
- Noto'g'ri `group` / `role` parametri → 400 `BAD_REQUEST`.
- Bo'sh guruh: «Bu ro'yxatda buyurtma yo'q» va tab soni 0.
- Telefonda (≤ 1023 px) jadval sarlavhasi ko'rinmaydi, kartochka saqlanadi.

---

### Task 1: Server — guruh, rol va sonlar

**Files:** Modify `apps/api/src/admin/admin.dto.ts`, `admin-orders.service.ts`, `admin-users.service.ts`,
`admin.controller.ts`; Test `apps/api/test/admin-orders.spec.ts`, `admin-users.spec.ts`.

**Interfaces (Produces):**
- `GET /api/admin/orders?group=waiting|new|active|done|cancelled` → `{ orders, counts: { waiting, new, active, done, cancelled, all } }` (sonlar har doim hamma buyurtmalar bo'yicha).
- `GET /api/admin/users?q=&role=CUSTOMER|MASTER` → `{ users, counts: { all, CUSTOMER, MASTER } }` (sonlar `q` ga mos, `role` ga emas).

- [ ] Testlar: `group=active` faqat jarayondagilar; `group=waiting` = `?waiting=1`; `counts` qiymatlari; `group=x`, `group=` → 400; `role=MASTER` faqat usta; `counts` `q` bilan; `role=ADMIN` → 400.
- [ ] `pnpm --filter api test admin-orders admin-users` → FAIL.
- [ ] Kod: `parseOrderGroup`, `parseUserRole`; `list` holatlar ro'yxatini qabul qiladi; `counts()` (`groupBy status` + kutayotganlar soni).
- [ ] Testlar PASS; commit «Admin lists: status groups, role filter and counts».

### Task 2: Sayt — buyurtmalar tablari va jadval

**Files:** Create `apps/web/src/components/FilterTabs.tsx`; Modify `admin/hooks.ts`, `pages/AdminOrdersPage.tsx`,
6 lug'at; Test `pages/adminOrders.test.tsx`, `components/site.test.tsx` (mock yo'li).

**Interfaces:**
- `FilterTabs<K extends string>({ label, items, value, onChange }: { label: string; items: { key: K; label: string; count?: number; danger?: boolean }[]; value: K; onChange: (key: K) => void })` — `role="group"`, tugmalar `aria-pressed`.
- `type OrderGroup = 'waiting' | 'new' | 'active' | 'done' | 'cancelled'`; `useAdminOrders(group: OrderGroup | 'all')` → `{ orders, counts }`.
- Lug'at: `admin.orders.groups.{new, active, done, cancelled}`, `admin.orders.columns.{service, district, time, master, price, status}`.

- [ ] Testlar: 6 tab tartibda, sonlar bilan («Kutayotganlar 3»); «Jarayonda» bosilsa `GET /admin/orders?group=active`; standart «Hammasi» (`GET /admin/orders`); jadval sarlavhasi `aria-hidden`.
- [ ] FAIL → kod → PASS; `BackLink` `lg:hidden`; commit «Admin orders: grouped tabs with counts, table on desktop».

### Task 3: Sayt — foydalanuvchilar

**Files:** Modify `admin/hooks.ts`, `pages/AdminUsersPage.tsx`, 6 lug'at; Test `pages/adminUsers.test.tsx`.

**Interfaces:** `useAdminUsers(query: string, role: 'CUSTOMER' | 'MASTER' | 'all')` → `{ users, counts }`.
Lug'at: `admin.users.tabs.{all, CUSTOMER, MASTER}`, `admin.users.found(count)`, `admin.users.clear`,
`admin.users.columns.{name, role, phone, registered}`; `searchButton` o'chadi.

- [ ] Testlar: yozilgandan 300 ms keyin `q` bilan so'rov (bitta); Enter darhol; «2 ta topildi»; tozalash tugmasi bo'sh qidiruvga qaytaradi; «Ustalar» → `role=MASTER`; qidiruv tugmasi yo'q.
- [ ] FAIL → kod → PASS; commit «Admin users: live search, role tabs, table on desktop».

### Task 4: Tekshirish va hujjatlar

- [ ] `pnpm --filter web test`, `pnpm --filter api test`, `pnpm --filter web build` yashil.
- [ ] Brauzerda 1440 va 375 px, kun/tun.
- [ ] `docs/holat.md`, `docs/sessiyalar.md`; push.
