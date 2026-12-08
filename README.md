<p align="center">
  <img src="./docs/paddock-logo.svg" alt="Logo PadDock" width="260" />
</p>

<p align="center">
  Platform booking unit konsol gaming lounge (PS4, PS5, Ruang VIP), live floor-plan interaktif, kasir operator POS, open-tab F&amp;B, saldo paket jam, dan mini-turnamen bracket otomatis.
</p>

<p align="center">
  <a href="#tampilan-aplikasi">Tampilan</a> ·
  <a href="#fitur-utama">Fitur Utama</a> ·
  <a href="#arsitektur-sistem">Arsitektur</a> ·
  <a href="#menjalankan-secara-lokal">Instalasi Lokal</a> ·
  <a href="#akun-demo">Akun Demo</a> ·
  <a href="./SECURITY.md">Keamanan</a>
</p>

---

## Ringkasan Proyek

PadDock menyatukan operasional *console gaming lounge* modern ke dalam satu aplikasi *full-stack*: peta denah kursi live dengan ketersediaan real-time, reservasi online tanpa bentrok jadwal, meja kasir POS untuk *walk-in* & *open-tab* F&B, buku besar saldo paket jam, serta manajemen mini-turnamen sistem gugur (*single elimination*).

Pelanggan dapat memantau unit kosong tanpa login, memesan kursi dengan pilihan Bayar Lunas, DP 50%, atau Saldo Paket Jam, check-in menggunakan Digital Pass QR di kasir, hingga memesan makanan/minuman langsung ke kursi saat sesi berjalan. Seluruh jadwal unit dikunci pada level database dengan PostgreSQL `EXCLUDE USING gist` sehingga mustahil terjadi *double-booking* walau diakses bersamaan.

---

## Tampilan Aplikasi

### Tampilan Desktop

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/landing-page.jpg" alt="Landing Page PadDock" width="100%" /><br />
      <sub><strong>Landing Page</strong> - Tema gelap 0px tactical launcher, kelas arena, dan jadwal turnamen</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/floor-plan.png" alt="Denah Live Floor-Plan" width="100%" /><br />
      <sub><strong>Denah Live Interaktif</strong> - Status unit PS4/PS5/VIP real-time, filter game, dan detail spek</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/customer-dashboard.png" alt="Dashboard Pelanggan" width="100%" /><br />
      <sub><strong>Dashboard Pelanggan</strong> - Booking terdekat, saldo paket jam, riwayat main, dan Kartu Member 10-Stamp</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/tournament-bracket.png" alt="Detail & Bracket Turnamen" width="100%" /><br />
      <sub><strong>Mini-Turnamen &amp; Bracket</strong> - Pendaftaran slot, hadiah juara, dan bagan sistem gugur live</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/operator-board.png" alt="Control Board Operator" width="100%" /><br />
      <sub><strong>Control Board Operator POS</strong> - Timer sesi aktif, Check-In QR 2-tahap, open-tab F&amp;B, dan cetak struk</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/admin-analytics.png" alt="Dashboard Analytics Admin" width="100%" /><br />
      <sub><strong>Admin Analytics &amp; Audit</strong> - Omzet 30 hari, grafik jam sibuk, peringatan selisih kas, dan ekspor CSV</sub>
    </td>
  </tr>
</table>

### Tampilan Mobile

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/mobile-landing.jpg" alt="Landing Page Mobile Portrait" width="260" /><br />
      <sub><strong>Landing Page</strong> - Hero responsif dan navigasi hamburger khusus mobile</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/mobile-floor-plan.png" alt="Denah Unit Mobile Portrait" width="260" /><br />
      <sub><strong>Denah Live</strong> - Pemilihan kursi, filter zona, dan drawer detail spesifikasi unit</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/mobile-booking-wizard.png" alt="Buat Booking Mobile Portrait" width="260" /><br />
      <sub><strong>Booking Wizard</strong> - Pemilihan unit, tanggal native OS, slot jam, dan paket durasi</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/mobile-booking-detail.png" alt="Detail Sesi Aktif dan Open-Tab F&B Mobile Portrait" width="260" /><br />
      <sub><strong>Detail Sesi &amp; Open-Tab F&amp;B</strong> - Timer sesi aktif, Digital Pass QR, dan pesan makanan langsung ke kursi</sub>
    </td>
  </tr>
</table>

---

## Fitur Utama

### Publik & Live Floor-Plan
- Denah arena interaktif 2D (Sayap Kiri PS4, Sayap Kanan PS5, Zona VIP) dengan status real-time (`TERSEDIA`, `MAIN`, `DIBLOKIR TURNAMEN`, `MAINTENANCE`) serta timeline ketersediaan jam hari ini.
- Drawer detail unit lengkap dengan spesifikasi layar/audio, kapasitas, daftar game terinstal, dan tombol langsung ke Booking Wizard.
- Katalog mini-turnamen publik beserta detail hadiah, peraturan, slot tersisa, dan bagan bracket live.

### Pelanggan (`CUSTOMER`)
- Login/daftar via email & password atau 1-klik **Google OAuth**, dilengkapi fitur *Ingat email saya* dan *password strength indicator*.
- Booking Wizard lengkap: pilih unit, tanggal, slot jam, durasi/paket hemat, ekstra stik, serta metode bayar (**Bayar Lunas**, **DP 50%**, atau **Potong Saldo Paket Jam**).
- Digital Pass QR asli (`qrcode`) untuk check-in di kasir, hitung mundur sesi aktif, perpanjang durasi, serta pesan F&B langsung ke kursi (*open-tab*).
- Buku besar **Saldo Paket Jam** (`HourBalanceLedger`) bersifat *append-only* tanpa masa hangus, plus sistem loyalitas **Kartu Member 10-Stamp** (`ROOKIE` → `PRO` → `LEGEND`).

### Operator Kasir POS (`OPERATOR`)
- **Control Board** real-time: sesi berjalan dengan timer & indikator `OVERTIME`, *walk-in* cepat, perpanjang waktu, pindah unit, tambah stik ekstra, antrean pesanan F&B, *counter sale*, serta cetak struk thermal (`58mm`/`80mm`) via modal pratinjau.
- **Check-In / Scan QR 2-Tahap:** kamera scanner (ter-throttle & downscale ringan), unggah screenshot QR, atau ketik kode manual `PADD-XXXX` dengan pratinjau detail pelanggan & status sisa DP sebelum konfirmasi.
- **Reservasi Hari Ini** (filter tanggal, pengingat WhatsApp, tandai No-Show), **Meja Skor Turnamen** (input skor/WO & timer panggilan), serta **Kasir & Shift** (buka/tutup shift & rekonsiliasi laci kas).

### Admin Command Center (`ADMIN`)
- **Dashboard Analytics:** omzet 30 hari & hari ini (split sewa vs F&B), sesi aktif, antrean refund, peringatan selisih kas shift, grafik *Peak Hours*, dan pendapatan 7 hari terakhir.
- **Manajemen Master Data:** Unit & Denah, Katalog Game & mapping per unit, Tarif & Paket (Weekday/Weekend, Paket Durasi, Paket Deposit Jam, pengaturan operasional), Menu F&B (restock & arsip), dan Kelola Turnamen (buat, publikasikan + kunci unit, generate bracket otomatis).
- **Laporan & Audit:** tab Transaksi, Audit Shift, Antrean Refund, Audit Log sistem, Manajemen Akun Staff, serta ekspor CSV aman (anti formula injection).

---

## Arsitektur Sistem

```mermaid
flowchart LR
  subgraph Client["Next.js App Router (Client Components)"]
    UI["PadDock 0px Tactical Dark UI (Tailwind CSS v4)"]
    Charts["Recharts + QRCode + jsQR"]
  end

  subgraph Server["Next.js Server Actions & Route Handlers"]
    MW["Edge Middleware (RBAC) + Security Headers (CSP/HSTS)"]
    Auth["NextAuth v5 (Credentials + Google OAuth + Rate Limit)"]
    Svc["Domain Services (Booking, POS, Shift, Balance, Tournament)"]
    Webhook["Midtrans Webhook (SHA-512 + timingSafeEqual)"]
  end

  subgraph Infra["Docker Compose"]
    PG[("PostgreSQL 16 Alpine\nlocalhost:5434 -> 5432\n(GiST Exclusion Locks)")]
  end

  UI --> MW
  Charts --> UI
  MW --> Auth
  MW --> Svc
  Webhook --> Svc
  Svc --> PG
```

### Alur Status Booking (FSM)
Transisi status dikunci secara deterministik pada `src/lib/state-machine.ts`:

```text
PENDING_PAYMENT (Menunggu Pembayaran / Hold Slot)
  ├─> CONFIRMED (Lunas / DP 50% / Saldo Jam -> Siap Check-In)
  │     ├─> ACTIVE (Sedang Bermain -> Open-Tab F&B & Perpanjang)
  │     │     └─> COMPLETED (Checkout & Pelunasan Selesai)
  │     ├─> NO_SHOW (Lewat batas tenggang tanpa check-in)
  │     └─> CANCELLED (Dibatalkan pelanggan / admin)
  ├─> EXPIRED (Melewati batas waktu bayar)
  └─> CANCELLED (Dibatalkan sebelum bayar)
```

### Sorotan Rekayasa & Keamanan
- **Anti Double-Booking Level Database:** PostgreSQL `EXCLUDE USING gist` mencegah bentrok jadwal unit antara booking dan blokir unit turnamen secara atomik.
- **Keamanan Berlapis:** Prisma ORM (*parameterized queries*), validasi Zod di setiap Server Action, hashing `bcryptjs`, cookie `HttpOnly` + `SameSite=Lax`, verifikasi webhook Midtrans `SHA-512` (`crypto.timingSafeEqual`), sanitasi CSV (CWE-1236), serta security headers lengkap (`CSP`, `HSTS`, `X-Frame-Options: DENY`, `nosniff`).
- **Performa & Responsif:** `loading.tsx` skeleton `0px` di seluruh rute dinamis, 30+ composite `@@index` PostgreSQL, pagination di semua tabel, kompresi Gzip + AVIF/WebP, serta aturan anti auto-zoom iOS/iPadOS (`pointer: coarse`).

---

## Stack Teknologi dan Struktur Folder

| Bagian | Teknologi |
| :--- | :--- |
| Framework & Bahasa | Next.js 16 (App Router, Server Actions), React 19, TypeScript (`strict`) |
| UI & Styling | Tailwind CSS v4 (strict `0px` Tactical Dark), Lucide React, Recharts, Sonner, `qrcode`, `jsqr` |
| Database & ORM | PostgreSQL 16 (`btree_gist`), Prisma ORM |
| Autentikasi & Pembayaran | NextAuth v5 (Credentials + Google OAuth), `bcryptjs`, Zod, Midtrans Snap + Webhook SHA-512 |
| Pengujian & Infrastruktur | Vitest, Docker Compose (`postgres:16-alpine`, port `5434:5432`) |

```text
paddock/
├── docs/                   # Logo SVG resmi dan tangkapan layar aplikasi untuk README
├── prisma/                 # Skema Prisma, migrasi SQL (termasuk GiST), dan seeder
├── src/
│   ├── app/                # Next.js App Router: (public), (auth), (customer), (operator), (admin), api/
│   ├── components/         # Komponen UI domain (floor-plan, booking, operator, admin, tournaments, shared)
│   ├── lib/                # Auth, env validation, Prisma client, FSM, Midtrans, CSV, rate-limit, time WIB
│   └── server/             # Server Actions, Domain Services, dan Zod Validators
├── tests/                  # Unit tests & integration concurrency tests (Vitest)
├── docker-compose.yml      # PostgreSQL 16 Alpine pada port host 5434
├── PRD.md                  # Spesifikasi produk, alur peran, dan kontrak teknis
├── DESIGN_SYSTEM.md        # Sistem desain 0px Steam/Epic Tactical Dark Launcher
├── SECURITY.md             # Arsitektur keamanan OWASP, kontrol, dan daftar uji keamanan
└── AGENT_RULES.md          # Standar rekayasa kode dan gerbang verifikasi
```

---

## Menjalankan Secara Lokal

### Prasyarat
- Node.js `>= 20`
- Docker dan Docker Compose

### 1. Jalankan PostgreSQL (Port `5434`)
```bash
docker compose up -d
```

### 2. Konfigurasi Environment & Database
```bash
cp .env.example .env
npm install
npx prisma migrate dev
npx prisma db seed
```

### 3. Jalankan Aplikasi
```bash
npm run dev
```
Aplikasi berjalan di `http://localhost:3000`.

### 4. Jalankan Pengujian Otomatis
```bash
npx tsc --noEmit && npm test
```

---

## Akun Demo

Saat `DEMO_MODE="true"` di `.env`, halaman `/login` menyediakan tiga tombol **Akses Cepat Demo** yang terhubung langsung ke akun hasil seeder dengan kata sandi `paddock123`:

| Peran | Nama | Email | Rute Awal |
| :--- | :--- | :--- | :--- |
| `ADMIN` (Owner / Admin) | Hendra Gunawan | `admin@paddock.id` | `/admin` |
| `OPERATOR` (Kasir) | Sari Wulandari | `operator@paddock.id` | `/operator` |
| `CUSTOMER` (Pelanggan) | Dimas Pratama | `customer@paddock.id` | `/dashboard` |

---

## Dokumentasi Terkait

- [PRD.md](./PRD.md) - Spesifikasi produk, alur bisnis, skema database, dan roadmap fase.
- [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) - Sistem desain 0px Tactical Dark Launcher & panduan logo.
- [SECURITY.md](./SECURITY.md) - Arsitektur keamanan OWASP, trust boundaries, dan verifikasi keamanan.
- [AGENT_RULES.md](./AGENT_RULES.md) - Standar rekayasa kode dan gerbang verifikasi.
