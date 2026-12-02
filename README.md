# PadDock — Console Gaming Lounge Booking, POS & Mini-Tournament System

Aplikasi web manajemen **Console Gaming Lounge** (*in-place hourly play*, bukan sewa bawa pulang) berbasis **Next.js 15 App Router**, **TypeScript Strict**, **Tailwind CSS v4**, **Prisma**, dan **PostgreSQL 16**.

## Prasyarat & Setup Cepat

1. **Database PostgreSQL 16 (Docker — Port `5434:5432`):**
   ```bash
   docker compose up -d
   ```
   > **Penting:** Port host dikunci di **`5434`** agar tidak bentrok dengan PostgreSQL lain di host (`5432`/`5433`).

2. **Install dependensi, migrasi, dan seed data demo:**
   ```bash
   npm install
   npx prisma migrate deploy
   npm run db:seed
   ```
   Untuk reset penuh ke kondisi demo awal:
   ```bash
   npm run db:reset
   ```

3. **Jalankan server pengembangan (`http://localhost:3000`):**
   ```bash
   npm run dev
   ```

## Akun Demo (Password: `paddock123`)

| Role | Email | Zona Akses Utama |
|---|---|---|
| **Customer** | `customer@paddock.test` | `/dashboard`, `/booking/new`, `/bookings`, `/packages`, `/tournaments`, `/profile` |
| **Operator** | `operator@paddock.test` | `/operator`, `/operator/bookings`, `/operator/tournaments`, `/operator/shift`, `/operator/receipt/[id]` |
| **Admin** | `admin@paddock.test` | `/admin`, `/admin/units`, `/admin/games`, `/admin/pricing`, `/admin/fnb`, `/admin/tournaments`, `/admin/reports` |

## Pengujian & Verifikasi

```bash
# Type check & production build
npm run typecheck
npm run build

# Unit tests (state machine, pricing, Midtrans SHA-512, bracket, CSV)
npm test

# Full unit + PostgreSQL 16 concurrency integration tests
RUN_DB_TESTS=1 npm test
```

## Mode Pembayaran Lokal (Midtrans Sandbox)

Ketika `MIDTRANS_SERVER_KEY` menggunakan nilai placeholder lokal dan `MIDTRANS_IS_PRODUCTION=false`, antarmuka menampilkan banner **Midtrans Sandbox** beserta tombol **Simulasikan Bayar Sukses (Demo)** untuk menguji alur konfirmasi booking, Digital Pass QR, top-up saldo paket jam, dan pendaftaran turnamen secara penuh tanpa kartu sungguhan.
