# Kompyuter sayti — ish rejasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kompyuterda (≥ 1024 px) Home Service haqiqiy veb-sayt bo'lib ochiladi (2-variant ko'rinishi, yangi ma'lumot
sahifalari), telefonda hozirgi mobil ilova ko'rinishi o'zgarmaydi.

**Architecture:** Bitta web build. Kompyuter ko'rinishi faqat CSS bilan (Tailwind `lg:` = 1024 px): sayt menyusi va
footer `hidden lg:block`, mobil sarlavha va pastki menyu `lg:hidden`, kontent kengligi `max-w-[420px] lg:max-w-[1200px]`.
JS `matchMedia` ishlatilmaydi. Ustalar paneli (`panel.` manzili, `useInShell`) tegilmaydi.

**Tech Stack:** React 19, react-router 7, TanStack Query 5, Tailwind 4, vitest + Testing Library.

**Spec:** `docs/rejalar/2026-12-23-kompyuter-sayti.md`

## Global Constraints

- Kodda izoh yo'q (`//`, `/* */`, `{/* */}`), testlarda ham.
- Kompyuter chegarasi: `lg` (1024 px). Undan torda hozirgi ko'rinish piksel darajasida o'zgarmaydi.
- Ranglar faqat mavjud tokenlar orqali (`bg-brand`, `text-ink`, `bg-ground`, `bg-surface`, `text-muted`, `bg-accent`,
  `text-on-brand` …), shunda tun rejimi va boshqa rang tanlovlari ishlaydi. Shriftlar `font-display`, `font-sans`.
- Har yangi matn 6 lug'atda (`uz, kk, ky, tg, ru, en`), kalitlar `uz.ts` bilan bir xil (`dictionary.test.ts`).
- Ustalar uchun matnlarda raqam yo'q: platforma ulushi va qarz chegarasi yozilmaydi.
- Kafolat — faqat shartlar sahifasi; har buyurtmaga hujjat yasalmaydi.
- Buyurtma berish mantig'i, so'rovlari va tekshiruvlari o'zgarmaydi — faqat joylashuv.
- Formatlash: `pnpm dlx prettier@3.6.2 --single-quote --print-width 110 --write <fayllar>`.
- Testlar: `pnpm --filter web test` (hammasi yashil), `pnpm --filter web build`.

## Review Focus

- **Ekran 1023 ↔ 1024 px chegarasi:** bir vaqtda ikki menyu (pastki va tepadagi) yoki hech qaysi ko'rinmasligi kerak emas —
  har elementda juft klass (`lg:hidden` / `hidden lg:block`). Task 2 testi buni klasslar bo'yicha tekshiradi.
- **Kirgan foydalanuvchi mehmon sahifalarida** (`/biz-haqimizda` va h.k.): menyu uning roliga mos bo'lishi, «Kirish» emas,
  o'z bosh sahifasi ko'rinishi kerak. Task 3 testi.
- **Qidiruv panelida xizmat tanlanmagan holda «Usta chaqirish»:** forma yuborilmaydi, xizmat maydoni xato bilan
  belgilanadi; mehmon ro'yxatdan o'tish sahifasiga (keyin buyurtmaga), mijoz buyurtma sahifasiga xizmat bilan o'tadi. Task 4 testi.
- **Eski tab:** `vite:preloadError` qayta-qayta kelsa sahifa cheksiz qayta yuklanmasligi kerak (10 soniyada bir marta).
  Task 1 testi.
- **Panel manzili:** `panel.` da sayt menyusi va footer chiqmasligi kerak. Task 2 testi.

---

### Task 1: Telefon ramkasini olib tashlash, eski tab xatosi, o'z xato sahifamiz

**Files:**
- Delete: `apps/web/src/components/PhoneShell.tsx`, `apps/web/src/components/PhoneShell.test.tsx`
- Modify: `apps/web/src/main.tsx` (`PhoneFrameGate`, `isFullWidthPath`, `shouldReframe` va `router.subscribe` qayta
  yuklash bloki olib tashlanadi; `installChunkReload(window)` chaqiriladi)
- Create: `apps/web/src/chunkReload.ts`, `apps/web/src/chunkReload.test.ts`
- Create: `apps/web/src/components/RouteError.tsx`, `apps/web/src/components/RouteError.test.tsx`
- Modify: `apps/web/src/routes.tsx` — `appRoutes[0]` va `panelRoutes[0]` ga `errorElement: <RouteError />`
- Modify: 6 lug'at — `phoneView` o'chadi; `routeError: { title, text, reload, home }` qo'shiladi
  (uz: «Sahifa ochilmadi», «Sayt yangilangan bo'lishi mumkin. Sahifani qayta yuklang.», «Qayta yuklash», «Bosh sahifa»)

**Interfaces:**
- Produces: `installChunkReload(win: Window, now?: () => number): void`; `RouteError(): JSX.Element`.

- [ ] **Step 1: Failing tests**

`chunkReload.test.ts`:
- `reloads once when a lazy chunk fails` — `vite:preloadError` hodisasi → `location.reload` 1 marta, `event.defaultPrevented === true`.
- `does not reload again within 10 seconds` — ikkinchi hodisa 5 000 ms keyin → reload jami 1; 11 000 ms keyin → 2.
  Oxirgi vaqt `sessionStorage` `hs.chunkReloadAt` da (o'qish/yozish `try/catch`, xato bo'lsa ham reload ishlaydi).

`RouteError.test.tsx`: `createMemoryRouter` da xato tashlaydigan sahifa + `errorElement: <RouteError />` →
`heading` «Sahifa ochilmadi», `button` «Qayta yuklash» bosilganda `location.reload` chaqiriladi, `link` «Bosh sahifa» `href="/"`.
Inglizcha «Unexpected Application Error» matni yo'q.

- [ ] **Step 2:** `pnpm --filter web test chunkReload RouteError` → FAIL (modul yo'q).
- [ ] **Step 3:** Kod. `RouteError` matnni `useT()` dan oladi (provider yo'q bo'lsa `useT` o'zi `uz` qaytaradi).
- [ ] **Step 4:** Testlar yashil; `grep -rn "PhoneShell\|phoneView\|isFullWidthPath" apps/web/src` → bo'sh.
- [ ] **Step 5:** Commit «Phone frame removed, stale-tab reload, own route error page».

### Task 2: Sayt menyusi, footer va `Screen` ichiga ulash

**Files:**
- Create: `apps/web/src/site/nav.ts`, `apps/web/src/site/nav.test.ts`
- Create: `apps/web/src/components/SiteHeader.tsx`, `apps/web/src/components/SiteFooter.tsx`, `apps/web/src/components/site.test.tsx`
- Modify: `apps/web/src/components/CustomerScreen.tsx` (`Screen` ning panel bo'lmagan, shell bo'lmagan tarmog'i)
- Modify: 6 lug'at — `site.nav: { label, about, how, order, masters, warranty, help, call, login, logout, footerLabel, city }`
  (uz: «Sayt menyusi», «Biz haqimizda», «Qanday ishlaydi», «Buyurtma berish», «Ustalar uchun», «Kafolat», «Yordam»,
  «Usta chaqirish», «Kirish», «Chiqish», «Sayt yakuni», «Toshkent bo'ylab»)

**Interfaces:**
- Produces: `type SiteLink = { to: string; label: string }`;
  `siteNavItems(role: Role | undefined, t: Dictionary): SiteLink[]`;
  `siteCallLink(role: Role | undefined): string | null` (mehmon `/royxatdan-otish`, mijoz `/mijoz`, boshqalar `null`);
  `SiteHeader({ withLogout }: { withLogout?: boolean })` — rolni `useMe()` dan oladi;
  `SiteFooter()`; `SiteChrome({ children })` emas — `Screen` ularni o'zi joylaydi.

- [ ] **Step 1: Failing tests**

`nav.test.ts` — aniq ro'yxatlar (`to`):
- mehmon: `/biz-haqimizda, /qanday-ishlaydi, /buyurtma-berish, /ustalar-uchun, /kafolat`
- `CUSTOMER`: `/mijoz, /mijoz/buyurtmalar, /mijoz/profil, /yordam` (yorliqlar `t.nav.home/orders/profile`, `t.help.title`)
- `MASTER`: `MasterTabBar` dagi yo'llar va yorliqlar, o'sha tartibda (yo'llar ro'yxatini `TabBar.tsx` dan eksport qilib qayta ishlating)
- `ADMIN`: `/admin, /admin/buyurtmalar, /admin/shikoyatlar, /admin/hisob-kitob, /admin/xizmatlar, /admin/foydalanuvchilar`
  (yorliqlar `t.admin.back, t.admin.ordersLink, t.care.complaintsLink, t.care.paymentsLink, t.admin.servicesLink, t.admin.usersLink`)

`site.test.tsx` (`renderAt`, `mockApi` bilan):
- `/mijoz` da `navigation` «Sayt menyusi» bor, ichida «Buyurtmalarim»; uning `header` ota-elementi klassida `hidden` va `lg:block`.
- Pastki menyu (`navigation` `t.nav.label`) ota-o'ramida `lg:hidden`; mobil `AppHeader` o'ramida `lg:hidden`.
- `contentinfo` (footer) da havolalar: `/yordam`, `/maxfiylik`, `/shartlar`, `/kafolat`, `/ustalar-uchun`.
- `renderPanel('/usta')` (usta sessiyasi) — «Sayt menyusi» yo'q, footer yo'q.
- Joriy sahifa havolasida `aria-current="page"`.

- [ ] **Step 2:** testlar FAIL.
- [ ] **Step 3:** Kod. `SiteHeader`: chapda `Logo` + «Home Service» (`/` ga havola), o'rtada menyu, o'ngda
  `LanguageSwitcher`, `ThemeToggle`, mehmonga «Kirish» havolasi, `siteCallLink` bo'lsa sariq «Usta chaqirish»
  (`bg-accent text-on-accent`), kirganga «Chiqish» (`useLogout`). Balandlik 76 px, `bg-surface border-b border-line`,
  ichki konteyner `max-w-[1200px] px-10`. `SiteFooter`: logo, `t.site.nav.city`, havolalar (yuqoridagi beshta),
  `bg-surface border-t border-line`. `Screen`: `!panel && !inShell` bo'lsa `SiteHeader` (`<div className="hidden lg:block">`)
  `main` dan oldin, `AppHeader` `<div className="lg:hidden">` ichida, `bar` `<div className="lg:hidden">` ichida,
  `main` kengligi: oddiy `max-w-[420px] lg:max-w-[1200px] lg:px-10 lg:pt-10`, `wide` `max-w-[960px] lg:max-w-[1200px]`;
  `lg:pb-16` (pastki menyu yo'q), `main` dan keyin `SiteFooter` (`hidden lg:block`). `useCardList` panel bo'lmaganda
  ham `lg:grid-cols-2` beradi.
- [ ] **Step 4:** `pnpm --filter web test` hammasi yashil.
- [ ] **Step 5:** Commit «Desktop site header and footer around app screens».

### Task 3: Beshta ma'lumot sahifasi

**Files:**
- Create: `apps/web/src/components/InfoPage.tsx` (umumiy ramka: ko'k band + sarlavha + kirish matni, keyin bo'limlar)
- Create: `apps/web/src/pages/InfoPages.tsx` — `AboutPage`, `HowPage`, `OrderGuidePage`, `MastersInfoPage`, `WarrantyPage`
- Create: `apps/web/src/pages/infoPages.test.tsx`
- Modify: `apps/web/src/routes.tsx` — `appRoutes` ga lazy (`lazyFrom(() => import('./pages/InfoPages'))`):
  `/biz-haqimizda`, `/qanday-ishlaydi`, `/buyurtma-berish`, `/ustalar-uchun`, `/kafolat`; sessiyasiz ham ochiladi
- Modify: 6 lug'at — `info: { about: {...}, how: {...}, orderGuide: {...}, masters: {...}, warranty: {...} }`

**Interfaces:**
- Consumes: `Screen` (Task 2) — sahifalar `Screen` ichida, shunda telefonda mobil, kompyuterda sayt ramkasi.
- Produces: `InfoPage({ title, lead, children, action }: { title: string; lead: string; children: ReactNode; action?: ReactNode })`;
  `InfoSection({ title, children }: { title: string; children: ReactNode })`.

Mazmun (uz matnini ijrochi yozadi, faktlar faqat `uz.ts` dagi `help.faq`, `legal.terms`, `warranty`, `guest`, `home`
matnlaridan; yangi fakt o'ylab topilmaydi):
- **Biz haqimizda:** platforma nima va kimlar uchun; nima qilamiz (buyurtmani qabul qilish, ustaga ko'rsatish, narx,
  kafolat, shikoyat) va ishni kim bajaradi (mustaqil usta); Toshkent; to'rt tamoyil (narx oldindan, usta shaxsan
  tekshirilgan, 30 kun kafolat, shikoyat ko'rib chiqiladi); oxirida `SupportContacts` (aloqa sozlanmagan bo'lsa uning
  o'z matni chiqadi).
- **Qanday ishlaydi:** tartiblangan `ol` — tanlash; manzil va 2 soatlik vaqt (yoki «Hoziroq»); usta qabul qiladi;
  keladi; «…dan» va «Boshqa muammo»da smeta va tasdiq; ish va hisobot; tasdiqlash va naqd to'lov; baho.
- **Buyurtma berish:** birinchi marta kelganlar uchun — ro'yxatdan o'tish (ism, telefon, parol); narx turlari (aniq,
  «…dan», ko'rik 50 000 va u ish narxidan ayirilishi); shoshilinch +30%; material alohida; to'lov ish tugagach ustaga;
  bekor qilish va shikoyat; `action`: «Usta chaqirish» (`siteCallLink` yoki mehmon uchun `/royxatdan-otish`).
- **Ustalar uchun:** kimni qidiramiz (Toshkentdagi elektrik va santexnik); bosqichlar `ol` — murojaat, shaxsan
  uchrashuv, pasport va mahorat tekshiruvi, shartnoma, hisobni admin ochadi; ish qanday keladi (yangi buyurtmalar,
  tuman bo'yicha); foydali qoidalar (vaqtga kelish, smeta yuborish, hisobot va rasm, kafolat chaqiruvi, baho);
  raqamlar yo'q; `SupportContacts`; ustalar paneliga havola (`panelUrl()` dan `panel/host.ts`).
- **Kafolat:** 30 kun nimani qamraydi; qanday chaqiriladi («Kafolat bo'yicha chaqirish», usta bepul keladi); qachon
  berilmaydi (ilovadan tashqari kelishilgan ish, boshqa nosozlik — yangi buyurtma); shikoyat (30 kun) va baho (14 kun).

- [ ] **Step 1: Failing tests** (`infoPages.test.tsx`, sessiyasiz `mockApi`):
  - har yo'l uchun `heading level 1` matni `t.info.<page>.title` ga teng;
  - `/qanday-ishlaydi` da `list` ichida kamida 6 ta `listitem`;
  - `/ustalar-uchun` matnida `15%`, `300 000`, `ulush` so'zlari yo'q;
  - `/buyurtma-berish` mehmonda «Usta chaqirish» `href="/royxatdan-otish"`, `customer` sessiyasida `href="/mijoz"`;
  - `customer` sessiyasida `/kafolat` ochilganda sayt menyusida «Buyurtmalarim» bor, «Kirish» yo'q.
- [ ] **Step 2:** FAIL. **Step 3:** kod va 6 tildagi matn. **Step 4:** hammasi yashil.
- [ ] **Step 5:** Commit «About, how it works, ordering guide, for masters and warranty pages».

### Task 4: Bosh sahifa (2-variant) va qidiruv paneli

**Files:**
- Create: `apps/web/src/components/ServiceSearch.tsx`, `apps/web/src/components/ServiceSearch.test.tsx`
- Create: `apps/web/src/components/DesktopHero.tsx` (ko'k bosh qism: sarlavha, matn, `ServiceSearch`, ostida ikki fakt)
- Modify: `apps/web/src/pages/GuestHome.tsx` — mavjud mobil qism `lg:hidden` o'ramda qoladi; `hidden lg:block`
  kompyuter qismi: `SiteHeader`, `DesktopHero`, bo'limlar 2–6, `SiteFooter`
- Modify: `apps/web/src/pages/CustomerHome.tsx` — kompyuterda `DesktopHero` (sarlavha `t.customer.greeting(name)`)
  + xizmat bloklari; mobil o'zgarmaydi
- Modify: `apps/web/src/pages/GuestHome.test.tsx`, 6 lug'at — `site.home: { headline, lead, searchService,
  searchSubmit, searchMissing, aboutTitle, aboutText, stepsTitle, mastersTitle, mastersText,
  orderTitle, orderText, warrantyTitle, warrantyText, more }`
  (uz `headline`: «Uyda chiroq o'chdimi, kran oqyaptimi?», `searchSubmit`: «Usta chaqirish», `more`: «Batafsil»)

**Interfaces:**
- Consumes: `useCatalog()` (`catalog/hooks.ts`), `withNext` (`GuestHome.tsx` ishlatgan joydan), Task 3 sahifa yo'llari.
- Produces: `ServiceSearch({ role }: { role: Role | undefined })`.

Bosh sahifa bo'limlari (spec tartibi): 1 ko'k bosh qism + qidiruv; 2 «Biz haqimizda va ish faoliyati» (qisqa matn +
Elektrik va Santexnik bloklari, mavjud `Services` ma'lumotidan, narxlar bilan, har qator buyurtmaga olib boradi);
3 «To'rt qadam» (`t.guest.how.*`); 4 «Ustalar uchun» qisqa blok; 5 «Buyurtma berish» qisqa blok; 6 kafolat bloki
(tun rejimida ham o'qiladigan tokenlar bilan). Har bo'limda «Batafsil» → Task 3 sahifasi.

- [ ] **Step 1: Failing tests** (`ServiceSearch.test.tsx`):
  - `select` «Nima qilish kerak» ichida katalog xizmatlari nomlari, toifa bo'yicha `optgroup` (Elektrik, Santexnik);
  - xizmat tanlanmay yuborilsa — navigatsiya yo'q, `select` da `aria-invalid="true"` va `t.site.home.searchMissing`;
  - mehmon: `elektrSocket` tanlab yuborsa → `withNext('/royxatdan-otish', '/mijoz/buyurtma?xizmat=elektrSocket')`
    (`GuestHome.tsx` dagi xizmat havolalari bilan bir xil yo'l);
  - mijoz: `/mijoz/buyurtma?xizmat=elektrSocket` (`OrderPage` `xizmat` parametrini o'qiydi).
  `GuestHome.test.tsx`: kompyuter qismida `heading level 1` `t.site.home.headline`; havolalar `/biz-haqimizda`,
  `/qanday-ishlaydi`, `/ustalar-uchun`, `/buyurtma-berish`, `/kafolat`; mobil qism avvalgidek (mavjud testlar yashil).
- [ ] **Step 2:** FAIL. **Step 3:** kod.
- [ ] **Step 4:** hammasi yashil. **Step 5:** Commit «Desktop home page with service search».

### Task 5: Buyurtma sahifasi, kirish va ro'yxatdan o'tish — kompyuter joylashuvi

**Files:**
- Modify: `apps/web/src/pages/OrderPage.tsx` — `lg` da: tepada ko'k band (xizmat nomi sarlavha + mavjud `Steps`),
  ostida `lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-10`: chapda mavjud forma bo'limlari, o'ngda xulosa kartasi
  (xizmat, narx `PriceTag`, shoshilinch belgisi, jami, mavjud yuborish tugmasi) `lg:sticky lg:top-6`. Telefonda
  tugma va bo'limlar hozirgi joyida (bitta tugma — DOMda ikki marta emas: xulosa kartasi telefonda formaning oxirida turadi).
- Modify: `apps/web/src/components/AuthLayout.tsx` — `lg` da ikki ustun: chapda ko'k tanishtiruv (`t.guest.headline`,
  `t.guest.lead`, uch fakt), o'ngda mavjud karta; tepada `SiteHeader`, pastda `SiteFooter`.
- Modify: `apps/web/src/pages/OrderPage.test.tsx`

- [ ] **Step 1: Failing tests:** `OrderPage` da yuborish tugmasi bitta (`getAllByRole('button', {name: t.order.submit})`
  uzunligi 1) va u `complementary` (`aside`) ichida; `aside` da xizmat nomi va narx. Mavjud buyurtma testlari o'zgarmay yashil.
- [ ] **Step 2:** FAIL. **Step 3:** kod. **Step 4:** hammasi yashil, `pnpm --filter web build` o'tadi.
- [ ] **Step 5:** Commit «Desktop layout for order, login and register pages».

### Task 6: Hujjatlar

- [ ] `docs/holat.md`: `PhoneShell` qatori o'chadi; yangi fayllar (`site/nav.ts`, `SiteHeader`, `SiteFooter`, `InfoPage`,
  `InfoPages`, `ServiceSearch`, `DesktopHero`, `RouteError`, `chunkReload`); «Kompyuterda telefon ramkasi» o'rniga
  «Kompyuterda (≥ 1024 px) veb-sayt, telefonda ilova». `docs/sessiyalar.md` ga qator.
- [ ] Commit «Docs: desktop website».
