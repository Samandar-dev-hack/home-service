# Serverga chiqarish (VPS)

> **Hozirgi server** (Samandarning Virtarix VPS'i, 2026-12-20) Docker'siz ishlaydi, chunki unda boshqa saytlar
> nginx orqali turibdi: nginx + PM2, manzil https://homeservice.93-127-160-253.sslip.io, yangilash
> `bash /root/home-service-update.sh`, zaxira `/root/home-service-backup.sh` (har kecha 01:10). API `.env` da
> `HOST=127.0.0.1`, `TRUST_PROXY=1`, `UPLOAD_DIR=/var/lib/home-service/uploads`. Har kuni Toshkent vaqti 03:00 da
> `project-update@home-service.timer` GitHub `main` dagi yangi commitni o'zi joylaydi (oldin zaxira, ishlamasa eski
> versiyaga qaytadi; jurnal `/var/log/project-update/home-service.log`). Darhol kerak bo'lsa: `systemctl start
> project-update@home-service.service`. Bu umumiy tizim server-deploy skillida — boshqa loyihalarni ham ulash mumkin. Quyidagi Docker yo'li — bo'sh,
> faqat shu sayt turadigan yangi server uchun.

Sayt Docker Compose bilan ishlaydi: `db` (PostgreSQL 17), `api` (NestJS), `web` (Caddy — saytni beradi, `/api` ni
serverga uzatadi va https sertifikatini Let's Encrypt'dan o'zi oladi va yangilaydi).

## 1. Kerak bo'ladi

- VPS: Ubuntu 22.04 yoki 24.04, kamida 2 GB RAM, 20 GB disk.
- Domen (masalan `homeservice.uz`). Domen panelida **A yozuvi** server IP manziliga qaratiladi. Buni birinchi
  ishga tushirishdan **oldin** qiling: Caddy sertifikat olishi uchun domen serverga qarab turishi kerak.
- Serverga SSH orqali kirish (parol va kalitlarni o'zingiz kiritasiz).

## 2. Serverni tayyorlash (bir marta)

```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable
```

Keyin SSH'dan chiqib qayta kiring (docker guruhi kuchga kirishi uchun).

## 3. Kodni olish va sozlash

```bash
git clone https://github.com/Samandar-dev-hack/home-service.git home-service
cd home-service
cp .env.production.example .env.production
nano .env.production
```

`.env.production` ichida:

| Nom | Nima yoziladi |
|---|---|
| `DOMAIN` | Domeningiz, `https://` siz: `homeservice.uz` |
| `DB_PASSWORD` | Uzun tasodifiy parol: `openssl rand -hex 24` chiqargan qatorni qo'ying (faqat harf va raqam) |
| `JWT_SECRET` | `openssl rand -hex 48` chiqargan qator (kamida 32 belgi, aks holda server ishga tushmaydi) |
| `ADMIN_PHONE`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Birinchi admin: telefon (`+998…`), parol (kamida 8 belgi), ism |
| `YANDEX_GEOCODER_KEY` | Ixtiyoriy; bo'sh bo'lsa joylashuvdan manzil OpenStreetMap orqali topiladi |
| `VITE_SUPPORT_PHONE` | Ixtiyoriy; `/yordam` sahifasidagi «Qo'ng'iroq qilish» tugmasi raqami: `+998901234567`. Bo'sh bo'lsa tugma ko'rinmaydi |
| `VITE_SUPPORT_TELEGRAM` | Ixtiyoriy; «Telegramda yozish» tugmasi uchun Telegram nomi, `@` siz: `homeservice_uz`. Bo'sh bo'lsa tugma ko'rinmaydi |
| `VITE_SUPPORT_EMAIL` | Google Play uchun tavsiya etiladi; «Xat yozish» tugmasi va maxfiylik, shartlar, hisobni o'chirish sahifalaridagi aloqa pochtasi: `yordam@homeservice.uz`. Bo'sh bo'lsa telefon/Telegram, ular ham bo'lmasa «Shikoyat qilish» ko'rsatiladi |

`VITE_SUPPORT_*` saytga **yig'ish (build) paytida** yoziladi: Vite ularni faqat `pnpm --filter web build` vaqtida
o'qiydi, shuning uchun `docker-compose.yml` ularni `build.args` orqali `Dockerfile` ga uzatadi. Qiymatni o'zgartirgandan
keyin saytni qayta yig'ing: `docker compose --env-file .env.production up -d --build`. Ikkalasi ham bo'sh bo'lsa,
yordam sahifasi buyurtma sahifasidagi «Shikoyat qilish» tugmasini ko'rsatadi.

Bu fayl git'ga tushmaydi (`.gitignore`). Uni hech kimga yubormang.

## 4. Ishga tushirish

```bash
docker compose --env-file .env.production up -d --build
docker compose --env-file .env.production exec api node dist/seed/prisma/seed-admin.js
```

Birinchi buyruq hammasini quradi va yoqadi (birinchi marta 3–5 daqiqa). `api` har ishga tushganda bazaga yangi
migratsiyalarni o'zi qo'llaydi. Ikkinchi buyruq adminni yaratadi («Admin yaratildi»).

Tekshirish: brauzerda `https://DOMAIN` ochiladi, `https://DOMAIN/api/health` → `{"ok":true}`.

## 5. Yangilash

```bash
cd ~/home-service
git pull
docker compose --env-file .env.production up -d --build
```

## 6. Zaxira nusxa

`scripts/backup.sh` bazani (`backups/db_*.sql.gz`) va rasmlarni (`backups/uploads_*.tgz`) saqlaydi, 14 kundan
eskisini o'chiradi. Har kuni soat 03:00 da:

```bash
chmod +x scripts/backup.sh
(crontab -l 2>/dev/null; echo "0 3 * * * cd $HOME/home-service && ./scripts/backup.sh >> backups/backup.log 2>&1") | crontab -
```

Zaxirani vaqti-vaqti bilan serverdan tashqariga ham ko'chiring (masalan kompyuteringizga `scp` bilan): server
buzilsa, faqat shu nusxa qoladi.

Bazani zaxiradan tiklash (hozirgi ma'lumot o'chadi):

```bash
docker compose --env-file .env.production stop api
gunzip -c backups/db_SANA.sql.gz | docker compose --env-file .env.production exec -T db psql -U home_service -d home_service
docker compose --env-file .env.production start api
```

## 7. Kundalik buyruqlar

| Nima | Buyruq |
|---|---|
| Holat | `docker compose --env-file .env.production ps` |
| Server jurnali | `docker compose --env-file .env.production logs -f api` |
| Sayt va https jurnali | `docker compose --env-file .env.production logs -f web` |
| To'xtatish | `docker compose --env-file .env.production down` (ma'lumot o'chmaydi) |

## 8. Bilish kerak

- Migratsiyalar orasida `20261216120000_email_login` va `20261216150000_phone_login` bor — ular eski sinov
  hisoblarini o'chirgan. Serverda baza **noldan** yaratiladi, shuning uchun hech narsa o'chmaydi. Ularni haqiqiy
  foydalanuvchilari bor boshqa bazaga hech qachon qo'llamang.
- Tumanlar va xizmatlar narxlari birinchi migratsiyada yoziladi; narxlarni keyin admin panelidan o'zgartirasiz.
- `TRUST_PROXY=1` (compose'da yozilgan): server mijozning haqiqiy IP manzilini Caddy orqali ko'radi — parol
  taxminiga qarshi cheklov har bir odamga alohida ishlaydi.
- Sessiya cookie'si faqat https orqali yuboriladi (`NODE_ENV=production`), shuning uchun saytni `http://IP` orqali
  ochib kirib bo'lmaydi — domen va https shart.
