# Qisqa buyurtma jarayoni va to'lov usuli — qisqa dizayn (2026-12-23)

## Nima uchun

Samandar: «jarayon juda uzoq, byurokratiyaga o'xshaydi; usta va buyurtmachi qayta-qayta ilovaga kirib bosib chiqishi
kerak emas: buyurtma berdi, qabul qildi, ishni tugatdi va tasdiqladi — bo'ldi». To'lov: «buyurtmadan oldin karta yoki
naqd so'rasin»; Payme/Click shartnomasi yo'q — «o'zimiz uchun to'lov tizimi». Samandar «hozirgi berganlarimni barini
bajarib chiq» deb ikkala taklifni tasdiqladi.

## Yondashuvlar

1. **To'rt bosqich, smetasiz (tanlandi).** Berildi → Usta qabul qildi → Usta tugatdi → Mijoz tasdiqladi.
2. To'rt bosqich, «…dan» ishlarda smeta qoladi — mijoz uchun yana bir bosish.
3. Hozirgi yetti bosqich — Samandar rad etdi.

To'lov: kartadan pul yechish to'lov tizimisiz mumkin emas, karta raqamlarini saqlash taqiqlangan. Shuning uchun
**karta = o'tkazma** (Click/Payme/bank ilovasi orqali ustaning kartasiga); onlayn to'lov shartnomadan keyin shu tanlovga
ulanadi.

## Qarorlar

| Narsa | Qaror |
|---|---|
| Holatlar | `NEW → ACCEPTED → DONE_BY_MASTER → CONFIRMED` (+ `CANCELLED`). `ASSIGNED`, `ON_THE_WAY`, `IN_PROGRESS` endi qo'yilmaydi (enum qiymatlari qoladi, tarixda ko'rinadi) |
| Eski buyurtmalar | Yangi migratsiya: shu uch holatdagi buyurtmalar `ACCEPTED` ga o'tadi |
| Admin belgilashi | Darhol `ACCEPTED` (ustadan «Qabul qilaman» so'ralmaydi); usta sabab bilan voz kechishi mumkin |
| Usta tugmalari | «Qabul qilaman» (ro'yxatdan) va «Tugatdim». «Yo'lga chiqdim», «Boshladim», smeta yo'q. Ish rasmlari `ACCEPTED` da |
| Narx | «…dan» va «Joyida» ishlarda usta «Tugatdim» da yakuniy ish narxini yozadi (majburiy, smeta chegaralari); aniq narxda so'ralmaydi. Saqlanishi: `quoteAmount`, `quoteStatus = APPROVED`, narx `priceOrder('FIXED', …)` |
| Mijoz | Buyurtma beradi va tasdiqlaydi; tasdiqlashda yakuniy narxni ko'radi, rozi bo'lmasa shikoyat |
| Kelish vaqti | «~N daqiqa» olib tashlanadi; usta qabul qilgach ismi va telefoni ko'rinadi |
| To'lov usuli | Buyurtmada majburiy tanlov «Naqd» / «Karta» (`Order.paymentMethod`, `CASH`/`CARD`; eski so'rovlar uchun standart `CASH`) |
| Usta kartasi | Usta profilida ixtiyoriy «To'lov kartasi» (16 raqam, `MasterProfile.payoutCard`). Karta tanlangan buyurtmada mijoz qabul qilingandan keyin shu raqamni ko'radi va nusxalaydi; karta yo'q bo'lsa «Usta karta raqamini aytadi» |
| Hisob | Pul ustaga tushadi (naqd ham, karta ham), platforma ulushi va qarz chegarasi o'zgarmaydi. Admin buyurtmada to'lov usulini ko'radi |

## Qamrovdan tashqari

Onlayn to'lov (Payme/Click), kartadan avtomatik yechish, avtomatik tasdiqlash.
