# Sessiyalar

> Har sessiya oxirida bitta qisqa bo'lim qo'shiladi: nima qilindi, qaysi commitlar, nima qoldi. Eng yangisi tepada.

## 2026-12-31

- Parolni Telegram bot orqali tiklash: «Parolni unutdingizmi?» → bot → «Raqamni yuborish» → 15 daqiqalik bir martalik
  havola → yangi parol va darhol kirish. API telegram testlariga 6 ta test, web 4 ta test; brauzerda kirish havolasi,
  botsiz holat va eskirgan havola xatosi tekshirildi. Haqiqiy bot bilan sinov — bot serverda yoqilgach.
- Buyurtmada kelish vaqti faqat 08:00–21:00 (7 oraliq, oxirgisi 20:00–21:00); server ham shuni tekshiradi.
- Mijoz manzilini xaritada o'zi belgilaydi (Leaflet + OpenStreetMap, pin, «Shu joy» → tuman va ko'cha to'ladi). Brauzerda
  telefon o'lchamida sinaldi; buyurtma testida xarita o'rinbosari bilan tekshiriladi.

## 2026-12-30

- Dezinfeksiya, Mebel, Malyarka bo'limlari (har biri 6 xizmat, narxlar internetdagi Toshkent narxlaridan). Web 558 test.
- Abonement vaqtincha o'chirildi (SUBSCRIPTION_ENABLED kaliti, standart o'chiq): ustalar abonementsiz ishlaydi, abonement
  saytda ko'rinmaydi, matnlarda «hozircha bepul». Qayta yoqish: server .env da SUBSCRIPTION_ENABLED=1.
- Usta profili uchun 3 variant chizildi (canvas-design, dizayn/usta-profil/), Samandar B ni tanladi: 4 plitka (reyting,
  oylik daromad, abonement, ishlar), bo'limlar, sozlamalar alohida sahifada. Web 553 test; telefon o'lchamida suratga olindi.
- Usta o'zi ro'yxatdan o'tadi («Mijozman / Ustaman», 2 qadamli ariza: bo'lim; yashash va ish joyi), admin tasdiqlaydi,
  «Yangi usta» tugmasi yashirildi; to'rtinchi bo'lim «Eshik» (6 xizmat). API 393 test, web 550 test; brauzerda lokal
  usta ro'yxati → ariza → «ko'rib chiqilmoqda» tekshirildi. Admin tasdiqlashi faqat testlarda.
- Ustaning yashash joyi butun O'zbekiston bo'yicha: viloyat → tuman yoki shahar (14 hudud, 205 joy). Brauzerda
  Farg'ona → Qo'qon shahri bilan ariza yuborildi.

## 2026-12-24

- Telegram bildirishnomalari (ulash, 7 hodisa). API 382 test, web 549 test, build; brauzerda profil sahifasi
  (funksiya o'chiq holatda yashirin). Chat brauzerda tekshirilmadi — faqat testlar.
- Buyurtma chati (mijoz ↔ usta, admin o'qiydi). API 362 test, web 544 test, build. Hujjat tasdiqlash, xavfsiz
  to'lov va narx takliflari qilinmadi — sabablari rejada.
- Samandar: gigexchange sahifasidan qo'shimchalar — mehmon bosh sahifasiga so'nggi ishlar, raqamlar, tumanlar,
  savollar va ustalarga taklif; ochiq `GET /api/recent-jobs`. Web 536 test, build; brauzerda telefon va kompyuter.
- Samandar: «narxlarini qaytarib qo'ysang» — katalog narxi mijozga taxminiy narx sifatida qaytdi (bo'limlar, bosh
  sahifa, buyurtma sahifasi); yakuniy narxni usta aytadi, abonement o'zgarmadi. Web 531 test, build; brauzerda tekshirildi.
- Samandar: pul faqat ustalardan — oylik abonement; mijozga narx va to'lov tanlovi yo'q, narxni usta joyida aytadi.
  15% ulush va qarz o'rniga abonement (admin «+1 oy»), abonementsiz usta yangi ishlarni ko'rmaydi; «Kafel va hammom»
  ga 6 ta o'rnatish xizmati. API 350 test, web 530 test, build; brauzerda mijoz kafel va buyurtma sahifasi tekshirildi.
- Abonement narxi 69 000 so'm (Samandar): «+1 oy» oynasida oldindan yozilgan, ustaning «Abonement tugagan» blokida ko'rinadi.
- Samandar: ikkita admin panel (ustalar `panel.` manzilida, qolgani asosiy saytda) — bittaga birlashtirildi. Ustalar
  sahifalari asosiy saytning `/admin/ustalar` qismida, yon menyuda «Ustalar»; `panel.` manzilidagi admin asosiy saytga
  o'tkaziladi. Web: typecheck, 547 test; brauzerda kompyuter, telefon va panel yo'naltirishi tekshirildi.
- Samandar: jarayon juda uzoq — 4 bosqichga qisqartirildi (smeta, «yo'lga chiqdim», «boshladim» yo'q; yakuniy narx
  «Tugatdim» da). To'lov: «Naqd» / «Karta» (ustaning kartasiga o'tkazma, karta raqami saytga kiritilmaydi). Kafel
  bo'limi (6 xizmat, OLX va kompaniya narxlari asosida, Samandar «barini bajar» deb tasdiqladi). Commitlar `316000d`,
  Kafel merge. Testlar alohida bazada (`home_service_*`) — umumiy `test` sxemasida parallel sessiyalar to'qnashardi.

## 2026-12-23

- Admin ro'yxatlari (Samandar skrinshotlari, maket tasdiqlandi): buyurtmalarda 5 guruh tab va sonlar, foydalanuvchilarda
  jonli qidiruv, rol tablari, kompyuterda jadvallar. Commitlar `b444dd9`, `7c329e6`, `46f851c`. Reja
  `docs/rejalar/2026-12-23-admin-royxatlar.md`. Brauzerda soxta ma'lumot bilan tekshirildi (lokal baza boshqa
  sessiyaning `payoutCard` migratsiyasisiz edi).
- Samandar: «kompyuterda veb-sayt, telefonda mobil ilova bo'lsin, ko'rinishi rasvo». Ikki maket ko'rsatildi
  (Artifact), 2-variant tanlandi; keyin sahifalar: biz haqimizda, ish bosqichlari, ustalar uchun (raqamsiz), birinchi
  buyurtma, kafolat shartlari. Reja `docs/rejalar/2026-12-23-kompyuter-sayti*.md`.
- Qurildi (TDD, `executing-plans`): telefon ramkasi olib tashlandi; sayt menyusi va footer; 5 ma'lumot sahifasi
  (6 tilda, tarjimani agent qildi); kompyuter bosh sahifasi xizmat qidiruvi bilan; buyurtma, kirish, ro'yxatdan o'tish
  kompyuter joylashuvi; eski tab xatosi (`vite:preloadError` → bir marta qayta yuklash) va o'z xato sahifamiz.
  Commitlar `8aea4b2..c9d3116`. Testlar: sayt 527.
- Parallel sessiya: admin va usta uchun kompyuter yon menyusi (`SideMenu`, `site/side.tsx`), commit `3956353`;
  reja `docs/rejalar/2026-12-23-ish-menyusi*`.

## 2026-12-21

- Samandar: Moskva va boshqa saytlarni tekshirib, biznikiga solishtir. `deep-research` bilan to'rt yo'nalish (Rossiya,
  O'zbekiston/Qozog'iston, jahon, chetlab o'tish va naqd ulush) — hisobot `docs/tadqiqot/` (lokal). Asosiy xulosa:
  aniq narx va shaxsan tekshiruv Toshkentda bizda; zaif joy — ulushni qarz qilib yig'ish va xabarnoma yo'qligi.
- «Qolgan ishni bajarsang»: kichik g'oyalar qurildi (ikki agent, TDD): qarz chegarasi, «Shaxsan tekshirilgan»
  belgisi, kafolat va ko'rik matnlari, «jami qancha to'ladingiz». Lokalda haqiqiy buyurtma bilan sinaldi (tugatish →
  tasdiqlash → qarz → chegara → to'xtash). `code-review` (6 topilma: 3 tuzatildi) va `security-review` (zaiflik yo'q).
  Testlar: server 358, sayt 512.
- Samandar: ilovada faqat mijoz ro'yxatdan o'tsin, ustalarni admin kompyuterdagi alohida saytdan ro'yxatga olsin.
  Qarorlar (savol-javob bilan): usta ilovaga ham kiradi; panelga faqat «Ustalar» ko'chadi; alohida `panel.` manzili;
  parolni tizim yaratadi; ilovada ariza yo'q; tekshiruv belgilari; bo'lim — admin, tuman — usta; to'xtatish sabab
  bilan. Reja `docs/rejalar/2026-12-21-ustalar-paneli.md`.
- Ikki agent parallel (TDD): server (migratsiya, auth, admin ustalar, to'xtatish) va sayt (panel rejimi, qobiq,
  ustalar jadvali, yangi usta, parol sahifasi, 6 til). Men: shartnoma, brauzerda haqiqiy server bilan to'liq yo'l
  (ro'yxatga olish → bir martalik parol → majburiy yangi parol → to'xtatish → kira olmaydi), hujjatlar, nginx.
  Testlar: server 342, sayt 484.
- Samandar: Play Market'ga chiqish uchun nimalar yetishmasa, hammasini qil. Qarorlar: saytni ilovaga o'rash (TWA),
  hozircha sslip.io manzili, Java/Android SDK o'rnatilmaydi (faqat loyiha), support email keyin (`VITE_SUPPORT_EMAIL`).
- Agent (TDD): maxfiylik, shartlar, hisobni o'chirish (server + ilova + veb sahifa), maskable ikonka, offline sahifa.
  Men: `apps/android` TWA loyihasi, do'kon matnlari (uz/ru/en), data safety javoblari, grafika (feature graphic,
  6 skrinshot), yo'riqnoma; serverda nginx `/.well-known/` qoidasi (avval `index.html` qaytarardi).
- Samandar qoidasi: savol bo'lsa to'xtab qolma, boshqa ishlarni davom ettir (svetofor). Testlar: server 309, sayt 392.
- Video: `instagram  vedio mantaj/output/home-service-4-kun-mvp.mp4` (bugungi ishlar, 33,6 s).
- Tungi avtomatik yangilash (03:00 Toshkent) — server-deploy skillidagi umumiy `project-update`, faqat Home Service.
- `security-review` va `code-review` skill'lari bilan 3e8a2fe..HEAD tekshirildi: xavfsizlik — jiddiy topilma yo'q;
  kod — 6 ta, hammasi tuzatildi (usta qarz yoki tugatilgan buyurtma bilan hisobni o'chira olmaydi, admin
  sahifalarida o'chirilgan odam telefoni yashirin — umumiy `common/person.ts`, kafolat faqat tumani va bo'limi
  mos ustaga, `orderDir` bitta). Testlar: server 314, sayt 394.
- GitHub profili professional qilindi (Samandar so'rovi): repo `home-servece` → **`home-service`** deb qayta nomlandi,
  README inglizcha tavsif bilan yangilandi. Kompyuterdagi va serverdagi (`/root/home-service`) `origin` yangi manzilga
  o'tkazildi; hujjatlar va geocoder User-Agent'dagi havola tuzatildi.

## 2026-12-20

- Samandar: «bu dasturni MVP qilib chiqsang». Qarorlar: platforma ulushi 15%, server — o'z VPS'i.
- Serverga chiqarish: Docker Compose (Postgres, API, Caddy https), `TRUST_PROXY`, zaxira skripti, yo'riqnoma — `d6168d7`.
- Smeta va ish rasmlari — `4133aae`, `614a460`. Baho, shikoyat, kafolat, 15% ulush, usta daromadi, admin
  hisob-kitobi — `21eea40`, `63b3aca`. Mehmon bosh sahifasi, `/yordam`, ro'yxatdan keyin tanlangan xizmatga qaytish.
  Uchta agent ketma-ket (TDD), har biridan keyin testlar va typecheck.
- Brauzerda: mijoz №5 ga 5 yulduz qo'ydi (klaviatura bilan ham), usta «Daromad»da 78 000 → ulush 12 000, sof 66 000;
  admin «Hisob-kitob»da «To'landi» belgiladi; mehmon sahifasi va yordam 375 px da.
- Testlar: server 298, sayt 360. Docker bu kompyuterda yo'q — konteynerlar sinalmagan, production build ishga tushirildi.
- Serverga: VPS'da Home Service avvalroq (shu kuni) nginx + PM2 bilan joylangan edi — eng oxirgi `main` ga
  `home-service-update.sh` bilan yangilandi. API endi faqat `127.0.0.1` da (`HOST`, `098235a`). Kunlik zaxira cron
  qo'shildi. Admin buyurtma sahifasida platforma ulushi, katalog keshi 30 soniya — `f54bfd9`. Boshqa 9 sayt
  yangilashdan oldin va keyin bir xil javob berdi.

## 2026-12-17

- Samandar: «qolib ketgan ishlarni bajarsang» — 2-bosqich (admin paneli) qurildi, reja
  `docs/rejalar/2026-12-17-bosqich-2-admin.md`. Server va sayt ikki agent bilan parallel (TDD), uchinchi agent
  tekshirdi: xavfsizlik va poyga xatosi yo'q; tuzatilganlar — oyna yopilganda fokus qaytishi, Esc fokus tashqarida
  bo'lsa ham, 15 daqiqa chegarasi, admindan keyin telefon ramkasiga qaytish, «master-rejected» matni, belgilangan
  ustaga manzil va telefon qabul qilguncha yashirin. Brauzerda: admin №1 ni bekor qildi, №8 ni Demo Ustaga
  belgiladi, usta qabul qildi; narxlar sahifasi tekislandi («Saqlash» faqat o'zgarganda sariq), «Kutmoqda 1 kun».
  Testlar: server 246, sayt 286.
- Instagram reja (`docs/instagram-reja.md`): har kuni ustalarimiz bajargan haqiqiy ish Reel'i, 15–30 s, oldin → jarayon →
  keyin, «do'stingizga yuboring» chaqirig'i, hafta ritmi, caption shabloni. Matnni Claude tayyorlaydi, joylash — Samandar
  «ha» degandan keyin. Asos: `viral-*` skillari (`claude-skills` ga qo'shildi).
- Samandar: «Qachon kelsin?» tugmalari tartibsiz ko'rinardi. Endi kalendar varag'i: 4×2 bir xil kataklar — tepada
  Bugun / Ertaga / qisqa hafta kuni (Shan, Yak…), o'rtada katta sana, pastda oy; «Tezroq» sariq chaqmoq bilan.
  Ekran o'quvchiga to'liq nom aytiladi («Shanba, 19-dek»). Qisqa hafta kunlari 6 til lug'atida. Telefon o'lchamida
  tun va kun rejimida tekshirildi. Testlar: sayt 249.
- Samandar: hafta kunlari bo'lsa tushunarliroq — kun tanlash bir haftaga cho'zildi (Bugun, «Ertaga, Payshanba,
  17-dek», keyin «Juma, 18-dek» … 6 kun oldinga), hamma joyda «Shanba, 19-dek, 20:00–22:00». Hafta kunlari 6 til
  lug'atida, `Indin` olib tashlandi; serverda chegara 2 → 6 kun. Usta ekranlari brauzerda ham tekshirildi (ro'yxat,
  tafsilot, olish, mening buyurtmalarim). Testlar: server 223, sayt 249.
- Samandar: mijoz usta qachon kelishini tanlasin — 2 soatlik oraliq, istalgan soat. «Qachon kelsin?»: Tezroq /
  Bugun / Ertaga / Indin va 12 ta oraliq (bugunning o'tganlari yashirin). Server: `visitStart`, `SCHEDULED`,
  `VISIT_*` xatolari, migratsiya `20261217190000_visit_window`. Brauzerda «Ertaga, M12 17» chiqdi (Chrome'da
  o'zbekcha oy nomlari yo'q) — oy nomlari 6 til lug'atiga o'tkazildi, `Intl` sanada ishlatilmaydi. Brauzerda
  rejali buyurtma berildi, holat sahifasida «Ertaga, 14:00–16:00». Testlar: server 223, sayt 248.
- Samandar: manzildan xonadon va mo'ljal olib tashlansin, o'rniga avtomatik telefon raqam. Buyurtmada `contactPhone`
  (migratsiya `20261217170000_order_contact_phone`), bo'sh bo'lsa hisob raqami; usta shu raqamni ko'radi. Testlar:
  server 212, sayt 232.
- Samandar: mijozdan muammo tavsifi va rasm kerak emas. Buyurtma 2 qadam (xizmat → manzil, vaqt, narx); serverda
  tavsif ixtiyoriy, `DESCRIPTION_REQUIRED` olib tashlandi. Rasm API qoldi (keyin usta hisobotiga). Testlar: server 208,
  sayt 231.
- Samandar: «barcha skill'lardan foydalan». Uchta tekshiruv skill bilan: `security-review` (jiddiy zaiflik yo'q, 4 ta
  kichik — tuzatildi `da372ed`), `ponytail-audit` (kech rasmlar, geokoder navbati, indeks — `106c915`),
  `frontend-standard` (12 band: tun rejimi kontrasti, gradient matni, input chegaralari, fokus halqasi, xatoni maydonga
  bog'lash, sahifa sarlavhalari va fokus, rol bo'yicha yuklash 543→363 kB, Intl sana, narx zaxirasi, dialog inert,
  theme-color). Hammasi TDD bilan. Testlar: server 207, sayt 233.
- Samandar: manzil bosilganda Yandex taksi. Usta buyurtma sahifasida manzil Yandex Go havolasi (borish joyi —
  buyurtma nuqtasi), qo'shimcha «Yandex Go'da taksi» tugmasi. Kalit kerak emas.
- Samandar: narxlar ko'rinishi yaxshi emas → Anthropic'ning canvas-design skill'i GitHub'dan `~/.claude/skills/` ga
  o'rnatildi, u bilan narx dizayni chizildi (`dizayn/narxlar/`) va saytga qo'yildi. Foydalanuvchi 6 ta rangdan birini
  tanlaydi (pastda, bosganda darhol o'zgaradi, eslab qoladi). Brauzerda tun rejimida «Zumrad» bilan sinaldi. Sayt
  testlari: 215.
- **3-bosqich — usta ekranlari tayyor** (reja `1fc0600`): server (usta arizasi, buyurtma olish, holatlar, admin
  tasdig'i, mijoz tasdig'i) va sayt (usta ekranlari, `/admin/ustalar`). Voz kechishda usta manzilni qayta olmasligi
  uchun javob 204. API orqali to'liq jarayon sinaldi (ariza → tasdiq → shoshilinch buyurtma 78 000 → 3,9 km → olish →
  tugatish → tasdiq). Uchta ortiqcha API jarayoni to'xtatildi. Testlar: server 198, sayt 211.

## 2026-12-16

- Samandar qarori: **buyurtmani usta o'zi tanlaydi** (yaqinlik bo'yicha), admin faqat 15 daqiqada olinmaganini
  belgilaydi. `loyiha-rejasi.md` (qarorlar, holatlar, qoidalar) va `yol-xaritasi.md` (2- va 3-bosqich) yangilandi.
- Samandar aniqlashtirdi: Yandex kaliti kerak emas; maqsad — usta buyurtma manzilini xaritada ko'rib, o'ziga yaqinligini
  bilishi. 3-bosqichga yozildi (masofa, Yandex Xarita va yo'l ko'rsatish havolasi, aniq manzil qabul qilgandan keyin).
  Yandex Geocoder kodi kalitsiz OpenStreetMap bilan ishlayveradi.
- Samandar so'rovi: joylashuv Yandex orqali. `YANDEX_GEOCODER_KEY` bo'lsa Yandex Geocoder (ruscha tuman nomlari ham
  taniladi), bo'lmasa OpenStreetMap; manba yozuvi natijadan keyin chiqadi; «Xaritada ochish» → Yandex Xarita. Kalit hali
  yo'q — Samandar oladi. Testlar: server 163, sayt 173.
- Samandar so'rovi: manzil joylashuv bo'yicha — tuman va ko'cha o'zi, mijoz faqat uy raqamini yozadi. Server: `house`,
  koordinatalar (migratsiya `20261217090000_address_geo`), `GET /api/geo/reverse` (Nominatim). Sayt: «Joylashuvimni
  aniqlash». Brauzerda haqiqiy OpenStreetMap bilan sinaldi (Yunusobod, Amir Temur shoh ko'chasi). Testlar: server 147,
  sayt 172.
- **1-bosqich tayyor** (reja `e21ef24`): server — katalog, tumanlar, manzillar, buyurtmalar, rasmlar; sayt — buyurtma
  berish, buyurtmalarim, holat sahifasi, profil, bosh sahifa g'oyalari, telefonga o'rnatish. Ikki agent parallel
  qurdi, alohida agent serverni tekshirdi (NUL belgisi, `PHOTO_LOCKED`, bekor qilish matni, 10 manzil chegarasi
  tuzatildi). Brauzerda demo mijoz bilan buyurtma berildi, «Usta yo'lda ~25 daqiqa» bazada qo'lda qo'yib ko'rildi
  (lokal bazadagi №1 buyurtma). Testlar: server 123, sayt 160.
- DomService saytidan g'oyalar ko'rib chiqildi. Samandar 5 tasini 1-bosqichga tasdiqladi (ishonch qatori, «Qanday
  ishlaydi», shoshilinch chaqiruv, ko'rik narxi, usta kelish vaqti) — `yol-xaritasi.md`, `loyiha-rejasi.md`; animatsiyali
  chizma `dizayn/1-bosqich-goyalar.html`. Qolganlari keyingi bosqichlarga yozildi. Samandar qarorlari: shoshilinch ustamasi +30%, kafolat 30 kun.
- Yana ikki video (ko'zli kirish kartasi, OTP tekshiruv animatsiyasi) bizning dizaynga moslandi: ko'zli yuzcha,
  suzuvchi maydon nomlari, parolni ko'rsatish, parol tekshiruvi animatsiyasi (aylanuvchi katakchalar → yashil ✓),
  xatoda silkinish. Testlarda «harakatni kamaytirish» yoqilgan (`vitest.setup.ts`), shuning uchun kutishlar yo'q.
  Sayt testlari: 120.
- Samandar ikki video yubordi («Dashboard V22», «Glassy Login»): shu muhit bizning ko'k-sariq dizaynga moslab
  qilindi — ochilish ekrani, oynasimon kartalar, 3D sharlar, `/salom` kutib olish sahifasi, parol chizig'i, harakatlar.
  Brauzerda tun va kun rejimida tekshirildi. Topilgan xato tuzatildi: kirishdan keyin «kirish» sahifasining o'zi
  bosh sahifaga burib yuborardi. Sayt testlari: 117.
- Toshkent elektrik narxlari internetdan yig'ildi; Samandar taklifni tasdiqladi. Bo'lim sahifasida har xizmat yonida
  narx va «Material alohida» izohi (6 tilda). Keyin santexnik narxlari ham yig'ilib tasdiqlandi va qo'yildi.
  Sayt testlari: 112.
- Xato: brauzer tekshiruvida demo mijoz paroli boshqa tab'dagi domservice.uz ga yuborilib ketdi (404). Demo
  parollar darhol yangilandi.

- Samandar qarori: email/kod o'rniga **telefon + parol, kodsiz** (Resend hisobi va domen ishi ko'p). Reja `1a92ea7`;
  server `bff0c4a`, sayt `3f6f1ea`, hujjatlar `9aa16ba`. Tekshirildi; brauzerda ro'yxatdan o'tish va noto'g'ri parol
  sinaldi. Testlar: server 81, sayt 111. Demo hisoblar telefon bilan yangilandi.

- SMS kod bilan tasdiqlash qurildi (server + sayt, tekshirildi, brauzerda sinaldi) — `b646063`, `d24f99c`.
- Kirish kartasi ekran o'rtasiga tushirildi — `83631a0`.
- Samandar qarori: SMS o'rniga email bilan kirish — reja `ab52310`; server `1584111`, `fc63621`; sayt `a81bb1e`.
  Ikkalasi tekshirildi, brauzerda ro'yxatdan o'tish sinaldi. Lokal bazadagi eski hisoblar o'chdi, demo hisoblar email
  bilan qayta yaratildi. Testlar: server 186, sayt 147.
- Kompyuter qayta yonganda git'dagi `refs/remotes/origin/main` buzilgan edi — o'chirib, qayta `fetch` qilindi.
- Loyiha holati fayli (`docs/holat.md`) va shu jurnal boshlandi: keyingi sessiyalar kodni boshidan o'qimasdan shu
  fayldan boshlaydi.

## 2026-12-15

- Loyiha boshlandi: topshiriq, logo va dizayn, yo'l xaritasi.
- 0-bosqich (kirish, uch rol, bosh sahifalar) — reja `docs/rejalar/2026-12-15-bosqich-0-asos.md`, natija
  `2026-12-15-bosqich-0-natija.md`.
- Mijozda Elektrik va Santexnik bo'limlari; 6 til va tun/kun; telefon ramkasi; `pnpm dev:telefon`.
