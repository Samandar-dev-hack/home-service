# Home Service — yo'l xaritasi

> Sana: 2026-12-15. Bu fayl **nima, qaysi tartibda va qancha vaqtda** qilinishini aytadi.
> Qarorlar va qoidalar — `loyiha-rejasi.md`. Har bosqichning aniq ish rejasi — `rejalar/`.
> Har bosqich tugaganda shu fayldagi katakchalar belgilanadi.

## 1. Katta maqsad va hozirgi chegara

| | Katta maqsad | Hozir (birinchi versiya) |
|---|---|---|
| Hudud | Markaziy Osiyo shaharlari | Toshkent shahri |
| Til | O'zbek, qozoq, qirg'iz, tojik, rus, ingliz | 6 til saytda tayyor (2026-12-15); qozoq, qirg'iz, tojik matnlarini ona tili egasi ko'rib chiqadi |
| Xizmat | Elektr, santexnika va boshqalar; ustalar turlarga bo'linadi | Elektr va santexnika (Samandar, 2026-12-15) |
| Mijoz | Oddiy foydalanuvchi, shirkat va tashkilotlar | Oddiy foydalanuvchi |
| Ko'rinish | Sayt va mobil ilova | Telefonga o'rnatiladigan sayt |

Poydevor katta maqsadga tayyor quriladi: matnlar tarjima faylida, bazada davlat → shahar → tuman, xizmatlar
turkumlarga bo'lingan, server mobil ilova uchun ham ishlaydi.

## 2. Rollar va kirish

| Rol | Qanday hisob ochadi | Kirgandan keyin | Nima qila oladi |
|---|---|---|---|
| Mijoz | Saytda o'zi: ism, telefon, parol | Darrov `/mijoz` | Buyurtma beradi, kuzatadi, tasdiqlaydi, baho qo'yadi |
| Usta | Saytda o'zi: ism, telefon, parol, keyin mutaxassislik, tuman va hujjatlar | `/usta` — admin tasdiqlaguncha «tekshirilmoqda» | Buyurtmani qabul qiladi, bajaradi, hisobot yozadi |
| Admin | Saytda ocholmaydi — alohida buyruq bilan yaratiladi | `/admin` | Ustalarni tasdiqlaydi, hech kim olmagan buyurtmani ustaga belgilaydi, narx va hisob-kitobni yuritadi |
| Tashkilot (keyin) | Admin ochib beradi | — | Bir nechta manzil, ustalar ro'yxati, oylik hisob-kitob |

**Kirish qoidalari**
- Telefon raqam va parol bilan. Raqam istalgan ko'rinishda yoziladi (`90 123 45 67`), tizim o'zi to'g'rilaydi.
- Bir marta kirgan odam 7 kun qayta kirmaydi.
- Bir daqiqada 5 martadan ortiq noto'g'ri urinish to'xtatiladi.
- Har rol faqat o'z sahifalarini ko'radi; boshqasini ochsa, o'z bosh sahifasiga qaytariladi.
- Parol unutilsa: birinchi versiyada admin yangi parol qo'yib beradi; keyin Telegram yoki SMS kod orqali.

## 3. Ekranlar ro'yxati (UI)

Belgilar: ✅ chizilgan · ⬜ chizilmagan. Jami 30 ekran, 2 tasi chizilgan, 7 tasi kodda tayyor (0-bosqich).

**Ochiq sahifalar (hamma ko'radi)**
- ⬜ Mehmon uchun bosh sahifa: xizmat nima, qanday ishlaydi, «Usta chaqirish»
- ⬜ Xizmatlar va narxlar
- ✅ Kirish (kodda)
- ✅ Ro'yxatdan o'tish (kodda)
- ⬜ Yordam va aloqa

**Mijoz**
- ✅ Bosh sahifa: Elektrik va Santexnik bo'limlari (kodda)
- ✅ Bo'lim xizmatlari ro'yxati (kodda)
- ⬜ Buyurtma berish — 3 qadam: xizmat → muammo va rasm → manzil va tasdiq
- ⬜ Buyurtmalarim
- ✅ Buyurtma holati
- ⬜ Smetani tasdiqlash
- ⬜ Ishni tasdiqlash va baho
- ⬜ Profil va manzillar
- ⬜ Bildirishnomalar

**Usta**
- ⬜ Ariza: mutaxassislik, tumanlar, hujjatlar
- ✅ Tekshiruv holati (kodda)
- ⬜ Buyurtmalar ro'yxati
- ⬜ Buyurtma tafsiloti: qabul yoki rad, «Yo'ldaman», «Boshladim», «Tugatdim»
- ⬜ Ish hisoboti: oldin va keyin rasm, material
- ⬜ Smeta yozish
- ⬜ Daromad va platformaga qarz
- ⬜ Profil

**Admin** (kompyuter uchun ham qulay)
- ✅ Umumiy ko'rinish (kodda, faqat sonlar)
- ⬜ Buyurtmalar va ustani belgilash
- ⬜ Ustalar: arizalarni tasdiqlash
- ⬜ Mijozlar
- ⬜ Xizmatlar va narxlar
- ⬜ Hisob-kitob: ustalarning qarzi va to'lovlari
- ⬜ Shikoyatlar va baholar

## 4. UX maqsadlari (har ekran shularga tekshiriladi)

1. Mijoz buyurtmani **3 qadamda, 1 daqiqa ichida** beradi.
2. Har ekranda **bitta asosiy tugma** bor, u sariq.
3. Mijoz **narxni buyurtmadan oldin** ko'radi.
4. Buyurtma holati **har doim ko'rinadi**: hozir nima bo'lyapti va keyin nima bo'ladi.
5. Telefonda **360 px** kenglikda yon tomonga surilmaydi; bosiladigan narsa kamida **44 px**.
6. Har ekranda to'rt holat chizilgan: **yuklanmoqda, bo'sh, xato, tayyor**.
7. Xato matni **nima bo'lganini va nima qilishni** aytadi, o'zbek tilida.
8. Matn va fon orasidagi farq kamida **4,5 : 1**; hamma narsani klaviatura bilan bosib bo'ladi.
9. Ikki marta bosish **ikki marta yozuv yaratmaydi**.
10. Internet uzilsa, ilova buni **aytadi** va kiritilgan ma'lumotni yo'qotmaydi.

## 5. Ish ro'yxati

### 0-bosqich — asos · reja: `rejalar/2026-12-15-bosqich-0-asos.md` · natija: `rejalar/2026-12-15-bosqich-0-natija.md` · ✅ 2026-12-15
- **Backend:** ✅ ish maydoni va `/api/health` · ✅ baza: foydalanuvchi va usta · ✅ ro'yxatdan o'tish, kirish, chiqish · ✅ rol tekshiruvi va admin yaratish
- **Frontend:** ✅ sayt asosi, ranglar, shriftlar, tarjima fayli · ✅ kirish va ro'yxatdan o'tish · ✅ uch rolning bosh sahifasi · ✅ mijozda Elektrik va Santexnik bo'limlari
- **Dizayn:** ✅ logo va ranglar · ✅ kirish va ro'yxatdan o'tish ekranlari (kodda)

### 1-bosqich — mijoz buyurtmasi · reja: `rejalar/2026-12-16-bosqich-1-buyurtma.md` · ✅ 2026-12-16
- **Backend:** ✅ tuman (Toshkent, 12 ta) · ✅ xizmatlar va narxlar · ✅ manzillar · ✅ buyurtma yaratish va rasm yuklash · ✅ buyurtma holatlari va tarixi
- **Frontend:** ✅ buyurtma berish (3 qadam) · ✅ buyurtmalarim · ✅ buyurtma holati · ✅ profil va manzillar
- **Dizayn:** ✅ buyurtma berish · ✅ buyurtmalarim · ✅ profil
- **Ilova:** ✅ saytni telefonga o'rnatish (belgi, nom, to'liq ekran)
- **Qo'shimcha g'oyalar** (DomService saytidan olingan, Samandar tasdiqladi 2026-12-16; animatsiyali chizma
  `dizayn/1-bosqich-goyalar.html`):
  1. ✅ **Ishonch qatori** bosh sahifada: «Narx oldindan · Material alohida · Usta tekshirilgan» — yozuvlar birin-ketin chiqadi.
  2. ✅ **«Qanday ishlaydi» — 3 qadam:** xizmatni tanlaysiz → usta qabul qiladi → ish tugagach tasdiqlaysiz; qadamlar navbat bilan yonadi.
  3. ✅ **Shoshilinch chaqiruv** (uchqun, hid, suv toshqini): qizil tugma, atrofida halqa; buyurtma navbatda birinchi, narxga **+30%** ustama (Samandar, 2026-12-16; mijoz summani oldindan ko'radi). Backend: buyurtmada `urgent` belgisi.
  4. ✅ **Ko'rik narxi** «Boshqa muammo» uchun: «Usta kelib ko'radi — 50 000 so'm. Ish bajarilsa, ish narxidan ayiriladi.» Matn yozilgach karta chiqadi.
  5. ✅ **Usta kelish vaqti** holat sahifasida: «Usta yo'lda — ~25 daqiqa», yo'lak va sanoq. Daqiqani usta «Yo'ldaman» bosganda kiritadi (3-bosqich); 1-bosqichda maydon va ko'rinish tayyorlanadi.

### 2-bosqich — admin · reja: `rejalar/2026-12-17-bosqich-2-admin.md` · ✅ 2026-12-17
- **Backend:** ✅ usta arizalari va tasdiqlash · ✅ olinmagan buyurtmani ustaga belgilash (15 daqiqa belgisi) · ✅ bekor qilish · ✅ xizmat va narxlarni boshqarish · ✅ parolni tiklash (admin yangi parol beradi)
- **Frontend:** ✅ umumiy ko'rinish · ✅ buyurtmalar · ✅ ustalar · ✅ foydalanuvchilar · ✅ xizmatlar va narxlar
- **Dizayn:** ✅ admin ekranlari (keng ekran, telefon ramkasisiz)

### 3-bosqich — usta · reja: `rejalar/2026-12-17-bosqich-3-usta.md` · ✅ 2026-12-20 (smeta va ish rasmlari bilan)
- **Manzil va masofa** (Samandar so'rovi, 2026-12-16): usta buyurtmani ko'rganda unga qanchalik yaqinligini biladi
  va shunga qarab qaror qiladi. Qabul qilishdan oldin: tuman va ustadan masofa («~3,2 km», ustaning joylashuvi
  bo'yicha, ruxsat bersa), xaritada taxminiy joy. Qabul qilgandan keyin: to'liq manzil, «Yandex Xaritada ochish» va
  «Yo'l ko'rsatish» (Yandex Xarita/Navigator, ustaning joyidan yo'nalish). Kalit kerak emas — oddiy havola.
- **Backend:** ⬜ ariza va hujjat yuklash (bo'lim va tumanlar) · ⬜ **yangi buyurtmalar ro'yxati masofa bilan, usta o'zi oladi** (birinchi olgan oladi) · ⬜ voz kechish (sabab bilan) · ⬜ admin belgilaganini qabul yoki rad · ⬜ holat o'zgarishlari · ⬜ ish hisoboti va materiallar · ⬜ smeta
- **Frontend:** ⬜ ariza · ⬜ buyurtmalar · ⬜ buyurtma tafsiloti · ⬜ ish hisoboti · ⬜ smeta · ⬜ mijozda smetani tasdiqlash
- **Dizayn:** ⬜ usta ekranlari (8 ta)

### 4-bosqich — yakun va hisob-kitob · reja: `rejalar/2026-12-17-smeta-baho-kafolat.md` · ✅ 2026-12-20 (bildirishnomalar keyingi bosqichga)
- **Backend:** ⬜ mijoz tasdig'i va baho · ⬜ kafolat chaqiruvi (30 kun) · ⬜ platforma foizi va usta qarzi · ⬜ bildirishnomalar · ⬜ shikoyatlar
- **Frontend:** ⬜ tasdiq va baho · ⬜ bildirishnomalar · ⬜ usta daromadi · ⬜ admin hisob-kitobi · ⬜ shikoyatlar
- **Dizayn:** ⬜ baho · ⬜ bildirishnomalar · ⬜ daromad · ⬜ hisob-kitob

### 5-bosqich — sinov va ishga tushirish · ✅ mehmon sahifasi, yordam, Docker va yo'riqnoma (2026-12-20); ⬜ VPS'ga chiqarish, telefonda sinov, tarjima tekshiruvi
- ⬜ Eskiz.uz bilan haqiqiy SMS sinovi; SMS suiiste'moliga qarshi himoya (rejalar/2026-12-16-sms-tasdiqlash.md, «Ishga tushirishdan oldin»)
- ⬜ Qozoq, qirg'iz, tojik (va rus, ingliz) matnlarini ona tili egasi tekshiradi
- ⬜ Uch rol bilan boshidan oxirigacha sinov, telefonda
- ⬜ Mehmon uchun bosh sahifa, xizmatlar va narxlar, yordam sahifasi
- ⬜ Server, domen, zaxira nusxa
- ⬜ Birinchi ustalar va narxlar ro'yxatini kiritish

### DomService'dan keyingi bosqichlarga olingan g'oyalar (2026-12-16)
- **Kafolat** va **baho/izoh** — 4-bosqichda allaqachon bor (kafolat 30 kun — Samandar tasdiqladi, 2026-12-16).
- ⬜ **Birinchi buyurtmaga chegirma** (10–15%) — platforma foizi hal bo'lgach, 4-bosqich.
- ⬜ **Yordam tugmasi** (qo'ng'iroq, Telegram) va **ko'p so'raladigan savollar** — 5-bosqichdagi yordam sahifasi bilan.
- ⬜ **Ish vaqti** (masalan 08:00–20:00; kechki buyurtma ertalabga) — 2-bosqich, admin sozlamasi.
- Olinmaydi: «2500+ buyurtma», «98% mamnun» kabi raqamlar — faqat bizning haqiqiy ma'lumotimiz bo'lganda.

### Keyingi bosqichlar (tartib bilan)
1. Telegram bot orqali xabarlar
2. Onlayn to'lov
3. Tashkilotlar uchun hisob
4. Mobil ilova (App Store va Google Play)
5. Obuna
6. Boshqa shaharlar va davlatlar

## 6. Muddat (taxminiy)

Hisob Samandar va Claude kuniga 3–4 soat birga ishlashiga asoslangan. Bu taxmin, va'da emas: birinchi bosqich
tugagach haqiqiy tezlik ko'rinadi va jadval shu yerda yangilanadi.

| Bosqich | Ish kuni |
|---|---|
| 0 — asos | 1 (tugadi, 2026-12-15) |
| 1 — mijoz buyurtmasi | 4–5 |
| 2 — admin | 3–4 |
| 3 — usta | 4–5 |
| 4 — yakun va hisob-kitob | 3–4 |
| 5 — sinov va ishga tushirish | 3–4 |
| **Jami** | **19–25 ish kuni (taxminan 4–5 hafta)** |

Dizayn har bosqich boshida shu bosqich ekranlari uchun qilinadi (1 kun) va yuqoridagi kunlarga kiradi.

## 7. Ish tartibi

Har bosqich bir xil yo'ldan o'tadi:

1. **Dizayn** — bosqich ekranlari chiziladi, Samandar ko'rib tasdiqlaydi.
2. **Ish rejasi** — `rejalar/` ga yoziladi, Samandar tasdiqlaydi.
3. **Kod** — har vazifa avval test, keyin kod.
4. **Tekshiruv** — testlar, brauzerda telefon kengligida ko'rish.
5. **Commit va push** — har tugagan vazifa `main` ga commit qilinadi va GitHub'ga push qilinadi
   (`Samandar-dev-hack/home-service`). Reja va dizayn o'zgarishlari ham.

## 8. Ochiq savollar

1. Platforma foizi necha foiz?
2. Xizmatlar ro'yxati va narxlari (Toshkent uchun) — Samandar tuzadi.
3. Usta haqi: foiz ayirilgani yetarlimi yoki baho uchun bonus ham bo'ladimi?
4. Ish vaqti (masalan 08:00–20:00) va shoshilinch chaqiruv kechasi ham ishlaydimi?
