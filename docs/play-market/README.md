# Home Service — Play Market'ga chiqarish

Ilova — **Trusted Web Activity (TWA)**: Android ilova saytimizni (`https://homeservice.93-127-160-253.sslip.io`)
brauzer panelisiz, to'liq ekranda ochadi. Kod bitta: saytga chiqqan har yangilik ilovada darhol ko'rinadi, ilovani
qayta yuklash faqat Android sozlamasi (ikonka, nom, domen) o'zgarganda kerak.

| Narsa | Qiymat |
|---|---|
| Paket nomi | `uz.homeservice.app` (domenga bog'liq emas — o'z domeningizga o'tsangiz ham o'zgarmaydi) |
| Ilova nomi | Home Service |
| Loyiha | `apps/android` (Gradle, `androidbrowserhelper` 2.5.0, targetSdk 35, minSdk 23) |
| Versiya | `versionCode 1`, `versionName 1.0.0` — har yangi yuklashda `versionCode` +1 (`apps/android/app/build.gradle`) |
| Maxfiylik siyosati | `https://homeservice.93-127-160-253.sslip.io/maxfiylik` |
| Hisobni o'chirish (veb) | `https://homeservice.93-127-160-253.sslip.io/hisobni-ochirish` |
| Grafika | `docs/play-market/grafika/` — ikonka 512×512, feature graphic 1024×500, 6 ta skrinshot 1080×1920 |
| Matnlar | `docs/play-market/matnlar.md` (uz, ru, en) |
| Ma'lumotlar xavfsizligi | `docs/play-market/data-safety.md` |

## 1. Kompyuterni tayyorlash (bir marta)

1. **Android Studio** o'rnating: https://developer.android.com/studio (Java va Android SDK o'zi bilan keladi).
2. Android Studio → **Open** → `C:\Users\Админ\Desktop\home-service\apps\android`. Birinchi ochishda Gradle va
   kutubxonalarni o'zi yuklaydi (5–10 daqiqa). «Gradle wrapper yo'q» desa — taklif qilgan tugmani bosing.

## 2. Imzo kaliti (eng muhim — yo'qotmang)

Android Studio → **Build → Generate Signed App Bundle / APK → Android App Bundle → Create new…**

- Fayl: `C:\Users\Админ\Documents\home-service-upload.jks` (repo papkasiga **qo'ymang**, `.gitignore` ham `*.jks` ni
  to'sadi).
- Parollarni **o'zingiz** o'ylab toping va parol menejeriga yozing. Kalit yoki parol yo'qolsa, ilovani yangilab
  bo'lmaydi.
- Alias: `upload`. Ism-familiya va «Toshkent, UZ» yetarli.
- **release** ni tanlang → `apps/android/app/release/app-release.aab` hosil bo'ladi.

## 3. Sayt bilan ilovani bog'lash (Digital Asset Links)

Ilova brauzer panelisiz ochilishi uchun sayt «bu ilova meniki» deb tasdiqlashi kerak.

1. Kalit barmoq izini oling (PowerShell):
   ```
   & "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -list -v -keystore "$HOME\Documents\home-service-upload.jks" -alias upload
   ```
   `SHA256:` qatoridagi `AA:BB:...` qiymatni nusxalang.
2. Play Console'da ilova yaratgach: **Test and release → Setup → App signing** — u yerda Google'ning **App signing key
   SHA-256** barmoq izi ham bor. Ikkalasi ham kerak.
3. `docs/play-market/assetlinks.template.json` ni `apps/web/public/.well-known/assetlinks.json` ga ko'chiring, ikkita
   barmoq izini qo'ying, commit + push, serverda `bash /root/home-service-update.sh`.
4. Tekshirish: `https://homeservice.93-127-160-253.sslip.io/.well-known/assetlinks.json` ochilsin va
   https://developers.google.com/digital-asset-links/tools/generator da «Test statement» yashil bo'lsin.

Barmoq izlarini Claude'ga yuborsangiz ham bo'ladi — ular sir emas (sir — `.jks` fayl va parollar).

## 4. Play Console

1. https://play.google.com/console — dasturchi hisobi (bir martalik 25 $, to'lovni o'zingiz qilasiz; shaxsiy
   hisoblar uchun Google shaxsni tasdiqlashni va **12 ta sinovchi bilan 14 kunlik yopiq sinovni** talab qiladi).
2. **Create app**: nomi «Home Service», til — o'zbek, App, Free.
3. **Store listing**: `matnlar.md` dagi matnlar, `grafika/` dagi rasmlar, toifa — *House & Home*, email — sizning
   support pochtangiz.
4. **App content**:
   - Privacy policy — yuqoridagi `/maxfiylik` havolasi.
   - App access — «All or some functionality is restricted»: tekshiruvchi uchun sinov mijoz va usta hisobini
     yarating (serverdagi saytda ro'yxatdan o'ting; ustani admin panelda tasdiqlang) va telefon/parolni shu yerga
     yozing.
   - Ads — No. Content rating — anketa (zo'ravonlik, qimor va h.k. yo'q). Target audience — 18+.
   - Data safety — `data-safety.md` bo'yicha. Account deletion — `/hisobni-ochirish` havolasi.
   - Government app — No. Financial features — No (pul ilova orqali o'tmaydi).
5. **Testing → Closed testing**: `app-release.aab` ni yuklang, sinovchilar ro'yxati (12+ email), 14 kun.
   Keyin **Production** ga o'tkazish so'rovi.

## 5. Yangilash

- Sayt o'zgarsa — hech narsa qilmaysiz, ilova o'zi yangi saytni ochadi.
- Android qismi o'zgarsa (domen, ikonka, rang): `build.gradle` da `versionCode` +1, Android Studio'da qayta
  Signed Bundle, Play Console'da yangi reliz.
- O'z domeningizga o'tsangiz: `apps/android/app/build.gradle` dagi `hostName`, `res/values/strings.xml` dagi
  `assetStatements`, yangi domenda `assetlinks.json`, keyin yangi reliz.
