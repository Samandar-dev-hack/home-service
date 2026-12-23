# Admin va usta uchun yon menyu (kompyuter) — qisqa dizayn (2026-12-23)

## Nima uchun

Samandar (skrinshot bilan): admin bo'limidagi tepa menyu havolalari yomon ko'rinadi. Oltita havola bir qatorga
sig'maydi, «Foydalanuvchilar» ikkinchi qatorga tushadi, sarlavha qiyshayadi (rus va qozoq tilida yanada uzunroq).
«Bosh sahifa» havolasi ham kerak emas.

## Yondashuvlar

1. **Chap yon menyu (tanlandi).** Ustalar panelidagi yon menyu ko'rinishi (oynasimon ustun, ikonkali havolalar,
   tanlangan bo'lim ko'k). Har tilda bir qatorda, bo'lim qo'shilsa ham sig'adi, jadvallarga joy ko'p; usta panelda
   ham, ilovada ham bir xil ko'rinadi.
2. Ikki qavatli tepa menyu (logo qatori + tablar qatori) — sayt menyusiga yaqin, lekin bo'lim qo'shilsa yana sig'maydi.
3. Bir qatorda ixcham tugmachalar — tor, nomlarni qisqartirish kerak.

## Qarorlar

| Narsa | Qaror |
|---|---|
| Kimga | Kirgan foydalanuvchi roli **ADMIN** yoki **MASTER** bo'lsa, asosiy saytning hamma `Screen` sahifalarida (yordam, huquqiy va ma'lumot sahifalari ham) |
| Qachon | Kompyuterda (≥ 1024 px, Tailwind `lg:`, faqat CSS). Telefonda hozirgi ko'rinish o'zgarmaydi |
| Nima o'rniga | Tepadagi sayt menyusi (`SiteHeader`) va footer (`SiteFooter`) shu rollarda kompyuterda chiqmaydi |
| Admin bandlari | Buyurtmalar, Shikoyatlar, Hisob-kitob, Xizmatlar va narxlar, Foydalanuvchilar. «Bosh sahifa» yo'q — logo `/admin` ga olib boradi |
| Usta bandlari | Yangi buyurtmalar, Buyurtmalarim, Daromad, Profil (hozirgi usta menyusi) |
| Ko'rinish | Ustalar panelidagi yon menyu (`PanelShell`) bilan bir xil: logo + «Home Service» + rol nomi, havolalar, pastda til, tun/kun, ism va rol, «Chiqish». Umumiy qism ajratib olinadi, panel ko'rinishi o'zgarmaydi |
| Matnlar | Yangi matn yo'q: bo'lim nomlari va rol nomlari (`panel.roles`) lug'atda bor |
| Mijoz va mehmon | O'zgarmaydi (tepada sayt menyusi va footer) |

## Qamrovdan tashqari

Admin sahifalarining ichki tuzilishi, ustalar paneli, telefon ko'rinishi, server.

## Ijrochiga qoldirilgan

Admin bandlari ikonkalari (mavjud `components/icons.tsx` dan), yon menyu ichidagi aniq o'lchamlar (panel bilan bir xil).
