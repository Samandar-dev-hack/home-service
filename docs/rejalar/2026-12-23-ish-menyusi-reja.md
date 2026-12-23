# Admin va usta yon menyusi — ish rejasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kompyuterda (≥ 1024 px) admin va usta asosiy saytda tepa menyu o'rniga ustalar panelidagi kabi chap yon
menyu bilan ishlaydi; telefon, mijoz va mehmon o'zgarmaydi.

**Architecture:** `PanelShell` dagi desktop `<aside>` `components/SideMenu.tsx` ga ajratiladi (panel uni o'zgarishsiz
ishlatadi). `Screen` rol ADMIN/MASTER bo'lsa `SiteHeader`/`SiteFooter` o'rniga `SideMenu` ni `hidden lg:block` ichida
qo'yadi, kontent `lg:pl-[272px]`. Bandlar `site/side.tsx` da.

**Tech Stack:** React 19, react-router 7, Tailwind 4, vitest + Testing Library.

**Spec:** `docs/rejalar/2026-12-23-ish-menyusi.md`

## Global Constraints

- Kodda izoh yo'q. Yangi lug'at matni yo'q (mavjud kalitlar: `t.admin.ordersLink`, `t.care.complaintsLink`,
  `t.care.paymentsLink`, `t.admin.servicesLink`, `t.admin.usersLink`, `t.panel.roles`, `t.panel.nav.label`,
  `t.master.nav.label`).
- Faqat CSS (`lg:`); `Screen` da `matchMedia` yo'q. Telefonda (< 1024 px) ko'rinish o'zgarmaydi.
- Ustalar paneli ko'rinishi o'zgarmaydi (`panel.test.tsx` yashil).
- `SiteHeader.tsx` ga tegilmaydi (boshqa sessiya tahrirlayapti). Boshqa ishning saqlanmagan fayllari commit qilinmaydi.
- Formatlash: `pnpm dlx prettier@3.6.2 --single-quote --print-width 110 --write <fayllar>`.

## Review Focus

- Admin `/yordam`, `/shartlar`, ma'lumot sahifalarida ham yon menyu (tepa menyu emas) — Task 2 testi `/yordam`.
- `headerLogout={false}` bo'lgan ekranlar (masalan majburiy parol almashtirish): yon menyuda ham «Chiqish» chiqmaydi.
- Sessiya yuklanayotganda (`useMe` pending) hozirgidek bandlarsiz tepa menyu chiziladi (`SiteHeader` o'zi bandlarni
  yashiradi); rol kelgach admin/ustada yon menyuga almashadi.
- Admin `/admin` (bosh sahifa)da hech bir band faol emas, logo `/admin` ga olib boradi.

---

### Task 1: `SideMenu` ni ajratish va admin/usta bandlari

**Files:**
- Create: `apps/web/src/components/SideMenu.tsx`, `apps/web/src/site/side.tsx`, `apps/web/src/site/side.test.ts`
- Modify: `apps/web/src/panel/PanelShell.tsx`, `apps/web/src/components/TabBar.tsx` (`masterKeys`, `masterPaths`,
  `masterIcons`, `masterLabels`, `masterTab` eksport; `masterLinks` o'chadi), `apps/web/src/site/nav.ts`
  (ADMIN/MASTER uchun `[]`), `apps/web/src/site/nav.test.ts`

**Interfaces:**
- Produces: `type SideMenuItem = { key; label; short; icon: ReactNode; to?; href?; active: boolean }`;
  `Brand({ compact?, subtitle, to })`;
  `SideMenu({ items, label, subtitle, home, hint?, withLogout? }: { items: SideMenuItem[]; label: string; subtitle: string; home: string; hint?: string; withLogout?: boolean })`
  — panel `<aside>` klasslari bilan;
  `workItems(role: Role | undefined, t: Dictionary, pathname: string): SideMenuItem[]`.

- [ ] **Step 1: Failing tests** `side.test.ts`:
  - ADMIN: `to` ro'yxati `['/admin/buyurtmalar','/admin/shikoyatlar','/admin/hisob-kitob','/admin/xizmatlar','/admin/foydalanuvchilar']`, yorliqlar yuqoridagi kalitlar; `/admin/buyurtmalar/5` da faqat birinchisi `active`; `/admin` da hech biri.
  - MASTER: `['/usta','/usta/buyurtmalar','/usta/daromad','/usta/profil']`, `/usta/daromad` da faqat uchinchisi `active`.
  - CUSTOMER va `undefined`: `[]`.
  - `nav.test.ts`: MASTER va ADMIN uchun `siteNavItems` `[]`.
- [ ] **Step 2:** `pnpm --filter web test side nav` → FAIL.
- [ ] **Step 3:** Kod. Admin ikonkalar: `ListIcon`, `WarningIcon`, `WalletIcon`, `BoltIcon`, `PeopleIcon` (22).
  `PanelShell` `SideMenu` (subtitle `t.panel.title`, home `/`, label `t.panel.nav.label`, hint `appHint`) va mobil
  sarlavhada `Brand compact` ishlatadi.
- [ ] **Step 4:** `pnpm --filter web test` yashil (panel testlari ham).

### Task 2: `Screen` ga ulash

**Files:**
- Modify: `apps/web/src/components/CustomerScreen.tsx`, `apps/web/src/components/site.test.tsx`

- [ ] **Step 1: Failing tests** `site.test.tsx`:
  - admin `/admin/buyurtmalar`: navigation `uz.panel.nav.label` (hidden) da «Buyurtmalar» havolasi `aria-current="page"`,
    `aside` ota-o'rami klassida `hidden` va `lg:block`; navigation `uz.site.nav.label` yo'q; `contentinfo` yo'q;
    `uz.admin.back` nomli havola menyuda yo'q.
  - admin `/yordam`: yon menyu bor, sayt menyusi yo'q.
  - usta `/usta`: navigation `uz.master.nav.label` (yon menyu, `hidden` ichida) va telefon tab menyusi `lg:hidden` da.
  - mijoz testlari o'zgarmaydi.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** `Screen`: hooklar (`useMe`, `useLocation`) `inShell` tekshiruvidan oldin;
  `work = site && (role === 'ADMIN' || role === 'MASTER')`; `work` bo'lsa `SideMenu` (label: ADMIN `t.panel.nav.label`,
  MASTER `t.master.nav.label`; subtitle `t.panel.roles[role]`; home `homePathFor(role)`; `withLogout={headerLogout}`)
  `<div className="hidden lg:block">` ichida, `main` atrofida `lg:pl-[272px]` o'rami, footer yo'q; qolgan `site`
  holatlarida `SiteHeader` va `SiteFooter` hozirgidek.
- [ ] **Step 4:** `pnpm --filter web test` va `pnpm --filter web build` yashil; brauzerda 1440 va 375 px, kun/tun.
- [ ] **Step 5:** Commit (faqat shu reja fayllari, path bo'yicha), `docs/holat.md`, `docs/sessiyalar.md`, push.
