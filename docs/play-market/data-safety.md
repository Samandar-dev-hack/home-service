# Play Console — Data safety javoblari

Ilova kodiga qarab yozilgan (2026-12-21). Ilova reklama, analitika yoki kuzatuv kutubxonalarini ishlatmaydi,
ma'lumot sotilmaydi, hamma narsa https orqali yuboriladi.

| Savol | Javob |
|---|---|
| Does your app collect or share user data? | Yes (collect). Share — No (uchinchi tomonga berilmaydi) |
| Is all data encrypted in transit? | Yes (https) |
| Do you provide a way to request data deletion? | Yes — ilovada Profil → Hisobni o'chirish; veb: `/hisobni-ochirish` |

| Ma'lumot turi | Yig'iladimi | Majburiymi | Maqsad |
|---|---|---|---|
| Personal info → Name | Ha | Majburiy | App functionality, Account management |
| Personal info → Phone number | Ha | Majburiy | App functionality, Account management |
| Personal info → Address | Ha | Majburiy (buyurtma uchun) | App functionality |
| Location → Precise location | Ha, faqat foydalanuvchi «Joylashuvimni aniqlash» bossa | Ixtiyoriy | App functionality (manzilni to'ldirish, ustaga masofa) |
| Photos and videos → Photos | Ha (buyurtma rasmlari, usta ish rasmlari; hujjat rasmi yuklanmaydi) | Ixtiyoriy | App functionality |
| App activity → Other user-generated content | Ha (baho, izoh, shikoyat) | Ixtiyoriy | App functionality |
| App info and performance | Yo'q | — | — |
| Device or other IDs | Yo'q | — | — |
| Financial info | Yo'q (pul ilova orqali o'tmaydi) | — | — |

Ma'lumot vaqtincha (ephemeral) emas, serverda saqlanadi; foydalanuvchi hisobini o'chirsa, shaxsiy ma'lumoti
o'chiriladi yoki anonimlashtiriladi (buyurtma tarixi ikkinchi tomon uchun ismsiz qoladi).
