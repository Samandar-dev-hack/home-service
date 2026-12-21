<p align="center">
  <img src="dizayn/logo/logo-yozuvli.svg" alt="Home Service" width="280">
</p>

<p align="center">
  Book an electrician or plumber to your home in Tashkent — from your phone, in your language.<br>
  <a href="https://homeservice.93-127-160-253.sslip.io"><b>Live demo</b></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/NestJS-11-E0234E?style=flat-square&logo=nestjs&logoColor=white" alt="NestJS 11">
  <img src="https://img.shields.io/badge/Prisma-6-2D3748?style=flat-square&logo=prisma&logoColor=white" alt="Prisma 6">
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL 16">
  <img src="https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19">
  <img src="https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite">
  <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS">
</p>

## About

Home Service connects people who need an electrician or a plumber with masters who do the job. The client picks a
service, sees the price up front, adds photos of the problem and chooses a time; a master takes the order; an admin
manages prices, users and orders.

- **Three roles** — client, master, admin — each with their own screens
- **Phone-first** — built for phones; on a computer it opens inside a phone frame
- **6 languages** — Uzbek, Russian, English, Kazakh, Kyrgyz, Tajik; server errors come back in the chosen language
- **Fair prices** — the server calculates the price, so it cannot be changed from the browser
- **Safe ordering** — an order is never created twice on a slow connection; photos are checked by type and size
- **Light and dark theme**, address lookup from the phone's location
- **Android app** — a Trusted Web Activity in `apps/android`, prepared for Google Play

## Architecture

| Part | Stack |
|---|---|
| `apps/api` | NestJS 11, Prisma 6, PostgreSQL 16, Jest |
| `apps/web` | React 19, Vite, Tailwind CSS, TanStack Query, React Router |
| `apps/android` | Trusted Web Activity wrapper for Google Play |
| Server | Linux VPS, nginx, PM2, Let's Encrypt HTTPS, nightly backups |

Every push to `main` reaches the server the next morning: a nightly job backs up the database, updates and rebuilds
the app, checks `/api/health`, and rolls back to the previous commit if the check fails.

## Run locally

Requires Node and pnpm. Full guide (Uzbek): [`docs/ishga-tushirish.md`](docs/ishga-tushirish.md).

```bash
pnpm install
pnpm dev:api
pnpm dev:web
pnpm test
pnpm typecheck
```

---

## Hujjatlar (o'zbekcha)

| Papka yoki fayl | Ichida nima |
|---|---|
| `apps/` | Kod: `apps/api` (server), `apps/web` (sayt), `apps/android` (Play Market ilovasi) |
| [`docs/holat.md`](docs/holat.md) | Hozirgi holat va keyingi qadamlar |
| [`docs/ishga-tushirish.md`](docs/ishga-tushirish.md) | Kompyuterda ishga tushirish: baza, `.env`, admin, testlar |
| [`docs/serverga-chiqarish.md`](docs/serverga-chiqarish.md) | Serverga chiqarish va yangilash |
| [`docs/loyiha-rejasi.md`](docs/loyiha-rejasi.md) | Loyiha rejasi: nima quriladi, qarorlar va qoidalar |
| [`docs/yol-xaritasi.md`](docs/yol-xaritasi.md) | Yo'l xaritasi: rollar, ekranlar ro'yxati, ish ro'yxati, muddat |
| [`docs/play-market/`](docs/play-market/) | Google Play uchun tayyorgarlik: matnlar, grafika, Data safety |
| `docs/rejalar/` | Har ishning aniq rejasi |
| `dizayn/` | Brend, logo, sahifa dizaynlari (HTML faylni brauzerda oching) |
