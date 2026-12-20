# Smeta, ish rasmlari, baho va kafolat

> Samandar: «qolgan ishlarni bajarsang» (2026-12-17). 3-bosqichning qolgani (smeta, ish hisoboti rasmlari) va
> 4-bosqichning platforma foiziga bog'liq bo'lmagan qismi (baho va izoh, 30 kunlik kafolat). Platforma foizi, usta
> qarzi va hisob-kitob — Samandar foizni aytgandan keyin.

## Qarorlar (sukut bo'yicha, Samandar o'zgartirishi mumkin)

1. **Smeta** faqat narxi «…dan» (`FROM`) va «joyida» (`ON_SITE`) xizmatlarda. Aniq narxli (`FIXED`) xizmatda smeta
   yo'q — narx oldindan ma'lum.
   - Usta joyiga borgach (`ON_THE_WAY` holatida) «Smeta yuborish»: ish haqi (1 000–50 000 000, 1 000 ga karrali) va
     qisqa tavsif (3–300 belgi). Shoshilinch buyurtmada +30% ustama smetaga ham qo'shiladi.
   - Mijoz holat sahifasida ko'radi: «Tasdiqlash» → buyurtma narxi smetaga almashadi, usta «Boshladim» bosa oladi;
     «Rad etish» → buyurtma bekor bo'ladi (sabab «Smeta rad etildi»), mijoz faqat ko'rik haqini (50 000) to'laydi.
   - Mijoz javob bermaguncha usta smetani o'zgartirib qayta yuborishi mumkin. `FROM`/`ON_SITE` buyurtmada tasdiqlangan
     smetasiz ishni boshlab bo'lmaydi.
   - Admin buyurtma sahifasida smetani va holatini ko'radi.
2. **Ish rasmlari:** usta ish davomida va tugatayotganda (`IN_PROGRESS`) 4 tagacha rasm yuklaydi («oldin/keyin»).
   Mijoz holat sahifasida, admin buyurtma sahifasida ko'radi. Fayl qoidalari mijoz rasmlari bilan bir xil.
3. **Baho:** mijoz ishni tasdiqlagandan keyin (`CONFIRMED`) 1–5 yulduz va ixtiyoriy izoh (300 belgigacha) qoldiradi,
   bir marta, 14 kun ichida. Usta o'z profilida o'rtacha baho va sonini ko'radi; admin ustalar va buyurtmalar
   sahifasida ko'radi. Usta mijoz izohini ko'radi, mijozning ismi bilan.
4. **Kafolat (30 kun):** `CONFIRMED` dan 30 kun ichida mijoz «Kafolat bo'yicha chaqirish» bosadi, muammoni qisqa
   yozadi. Yangi buyurtma yaratiladi: o'sha xizmat, o'sha manzil, narx 0, «Kafolat» belgisi, asl buyurtmaga havola,
   to'g'ridan-to'g'ri o'sha ustaga belgilanadi (`ASSIGNED`). Usta rad etsa, buyurtma yangi bo'lib admin ko'radi.
   Bir buyurtmaga bitta ochiq kafolat chaqiruvi.

5. **Platforma ulushi — 15%** (Samandar qarori, 2026-12-20): ustaning ish haqidan (smeta tasdiqlangan bo'lsa
   smetadan, shoshilinch ustamasi bilan), material summasidan olinmaydi. Mijoz pulni ustaga naqd beradi; usta
   platformaga 15% qarzdor bo'ladi. Admin «To'landi» deb belgilaydi, ustaning umumiy qarzini ko'radi.
6. **Usta daromadi:** bajarilgan ishlar ro'yxati, ish haqi, platforma ulushi, sof daromad, to'lanmagan qarz.
7. **Shikoyat:** mijoz 3 va undan past baho qo'ysa yoki «Shikoyat qilish» bosib yozsa — admin «Shikoyatlar» ro'yxatida
   ko'radi va «Ko'rib chiqildi» deb belgilaydi.
8. **Server:** Samandarning o'z VPS'i (Ubuntu) va domeni. Docker Compose (Postgres, API, Nginx bilan sayt), https
   (Let's Encrypt), zaxira nusxa; yo'riqnoma `docs/serverga-chiqarish.md`. Ulanish va kalitlarni Samandar o'zi kiritadi.

## Bajarish tartibi (MVP)

1. Smeta va ish rasmlari — server (migratsiya, TDD) va sayt (usta, mijoz, admin ekranlari, 6 til).
2. Baho, shikoyat va kafolat — server va sayt.
3. Platforma ulushi: usta daromadi, admin hisob-kitobi (to'landi belgisi, qarz).
4. Mehmon uchun bosh sahifa (xizmatlar va narxlar, qanday ishlaydi) va yordam sahifasi (qo'ng'iroq, Telegram, savollar).
5. Serverga chiqarish: Docker, Nginx, https, `trust proxy`, migratsiyalarni toza boshlang'ichga yig'ish, zaxira.
6. Tekshirish: testlar, brauzerda mijoz → usta → admin yo'li; hujjatlar; commit va push.
