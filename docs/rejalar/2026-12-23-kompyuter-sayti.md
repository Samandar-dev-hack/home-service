# Kompyuterda veb-sayt, telefonda ilova — dizayn (2026-12-23)

## Nima uchun

Samandar: «kompyuterda kirganimizda veb-sayt ochilsin, telefonda kirganimizda mobil ilova shaklida bo'lsin; ko'rinishi
rasvo». Hozir kompyuterda mijoz ilovasi telefon ramkasi ichida ko'rsatiladi (`PhoneShell`), bu sayt emas. Ikki maket
ko'rsatildi, Samandar **2-variantni** tanladi: ko'k bosh qism, qidiruv paneli, xizmatlar ikki katta blokda, to'q ko'k
xulosa kartasi. Maket: https://claude.ai/artifact/DPHrisWTC261Hk4E6jBphg (shaxsiy havola).

## Yondashuvlar

1. **Bitta sayt, kompyuter uchun alohida joylashuv (tanlandi).** Kod, hisob va buyurtma bitta; ekran kengligiga qarab
   ramka va joylashuv almashadi.
2. Kompyuter uchun alohida reklama sahifasi, qolgani ilova — tez, lekin kirgandan keyin baribir ilova ko'rinishi.
3. Paneldagidek chap menyu — ilovaga o'xshaydi, Samandar so'ragan «veb-sayt» emas.

## Qarorlar

| Narsa | Qaror |
|---|---|
| Kompyuter nima | Ekran kengligi **≥ 1024 px**. Undan tor (telefon, kichik planshet) — hozirgi mobil ko'rinish o'zgarmaydi |
| Telefon ramkasi | Olib tashlanadi (`PhoneShell`, `PhoneFrameGate`, qayta yuklash mantig'i) |
| Umumiy ramka (kompyuter) | Tepada sayt menyusi: logo, bo'limlar, til, tun/kun, Kirish yoki profil; pastda footer (Yordam, Maxfiylik, Shartlar, Ustalar uchun). Pastki tab menyu yashiriladi |
| Menyu bandlari | Mehmon: Xizmatlar, Qanday ishlaydi, Kafolat, Yordam, Kirish. Mijoz: Bosh sahifa, Buyurtmalarim, Profil, Yordam. Usta: hozirgi usta menyusi. Admin: hozirgi admin menyusi |
| Mehmon bosh sahifasi | 2-variant: ko'k bosh qism, katta sarlavha, qidiruv paneli (xizmat → «Usta chaqirish»), Elektrik va Santexnik bloklari narxlari bilan, «To'rt qadam», kafolat bloki |
| Qidiruv paneli | Faqat xizmat tanlash + «Usta chaqirish» (taklif): tuman va vaqt buyurtma sahifasida tanlanadi, u yerda manzil va bo'sh oraliqlar bor |
| Mijoz bosh sahifasi | Xuddi shu ko'k bosh qism va xizmat bloklari, «Salom, Ism» bilan |
| Buyurtma sahifasi | Ko'k band (sarlavha + jarayon chizig'i), chapda forma (manzil, vaqt, telefon), o'ngda to'q ko'k xulosa (xizmat, narx, shoshilinch, «Buyurtma berish»). Buyurtma mantig'i va tekshiruvlari o'zgarmaydi — faqat joylashuv |
| Qolgan sahifalar | Buyurtmalarim, buyurtma holati, profil, yordam, huquqiy sahifalar, usta sahifalari — yangi ramka ichida, kengroq (eng ko'pi 1200 px), mos joyda 2 ustun. Kirish va ro'yxatdan o'tish — ikki ustun (chapda ko'k tanishtiruv, o'ngda forma) |
| Ranglar, shriftlar | O'zgarmaydi (mavjud ranglar, Space Grotesk + Inter); tun rejimi va boshqa rang tanlovlari ishlaydi |
| Matnlar | Yangilari 6 tilda |
| Eski tab xatosi | Sayt yangilangandan keyin eski tab o'chirilgan faylni so'rasa, sahifa o'zi bir marta qayta yuklanadi; inglizcha xato sahifasi o'rniga o'z xato sahifamiz (taklif) |

## Sahifalar (Samandar, 2026-12-23)

Samandar: «birinchi sayt haqida to'liq ma'lumot, keyin biz haqimizda, ish faoliyati, ishlash bosqichlari, keyin ustalar
uchun foydali ma'lumotlar; birinchi kirgan uchun buyurtma berish sahifasi, unda buyurtma berish ma'lumotlari; ustalar
uchun ham shunday; kafolat ham bo'lsin». Tanlovlari: bosh sahifa + alohida sahifalar; kafolat — faqat shartlar sahifasi
(har buyurtmaga hujjat emas); ustalar uchun — raqamsiz (ulush va qarz chegarasi yozilmaydi); «Biz haqimizda» matnini
Claude yozadi, Samandar tuzatadi, aloqa raqamlari keyin.

Bosh sahifa (mehmon) bo'limlari, shu tartibda, har biri qisqa va o'z sahifasiga havola bilan:

1. **Sayt haqida** — ko'k bosh qism, sarlavha, qidiruv paneli.
2. **Biz haqimizda va ish faoliyati** — kimmiz, nima qilamiz (Toshkent, elektrik va santexnik, ustalar shaxsan
   tekshiriladi, narx oldindan), xizmatlar va narxlar bloklari.
3. **Ishlash bosqichlari** — to'rt qadam.
4. **Ustalar uchun** — qanday usta bo'linadi, nima beradi.
5. **Buyurtma berish** — birinchi marta kelgan mijoz uchun qisqa yo'riqnoma.
6. **Kafolat** — 30 kun, qisqacha.

Alohida sahifalar (telefonda ham ochiladi, mobil ko'rinishda):

| Manzil | Sahifa | Mazmuni |
|---|---|---|
| `/biz-haqimizda` | Biz haqimizda | Platforma nima, kimlar uchun, nima qilamiz va nima qilmaymiz (ishni usta bajaradi), qaysi tumanlar, tamoyillar (narx oldindan, shaxsan tekshirilgan usta, kafolat, shikoyat ko'rib chiqiladi), aloqa joyi |
| `/qanday-ishlaydi` | Ishlash bosqichlari | Buyurtmadan to'lovgacha batafsil: tanlash, manzil va vaqt, usta qabul qiladi, keladi, smeta (…dan narxlarda), ish, tasdiqlash, to'lov, baho |
| `/buyurtma-berish` | Buyurtma berish | Birinchi marta keluvchi uchun: ro'yxatdan o'tish, xizmat tanlash, narx turlari (aniq, «…dan», ko'rik), shoshilinch +30%, vaqt oralig'i, material alohida, to'lov naqd ustaga, bekor qilish; «Usta chaqirish» tugmasi |
| `/ustalar-uchun` | Ustalar uchun | Kimni qidiramiz, usta bo'lish bosqichlari (murojaat, uchrashuv, pasport va mahorat tekshiruvi, shartnoma, hisob ochiladi), ish qanday keladi, foydali qoidalar (vaqtga kelish, smeta, kafolat chaqiruvi, baho), ustalar paneliga havola; ulush va chegara raqamlari yozilmaydi |
| `/kafolat` | Kafolat | 30 kun nimani qamraydi, qanday chaqiriladi, qachon berilmaydi (ilovadan tashqari kelishilgan ish, boshqa nosozlik, material), shikoyat va baho |

Matnlar mavjud yordam va shartlar matnlariga mos (o'sha faktlar); 6 tilda.

## Qamrovdan tashqari

Ustalar paneli (allaqachon kompyuterga mos), server va baza, yangi funksiyalar, admin sahifalarining ichki tuzilishi.

## Tekshirish

Testlar (yangi ramka, menyu, bosh sahifa, buyurtma sahifasi joylashuvi), brauzerda 1440 px va 375 px kenglikda kunduzgi
va tungi ko'rinishda, kod ko'rib chiqish, so'ng serverga chiqarish.
