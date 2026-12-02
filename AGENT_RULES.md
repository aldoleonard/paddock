# PadDock — Agent Technical Rules & Execution Contract

| Atribut | Nilai |
|---|---|
| Proyek | **PadDock** — Console Gaming Lounge Booking, Live Floor-Plan, Session Billing & Mini-Tournament System |
| Versi | 1.0 — Non-Negotiable Engineering Contract |
| Tanggal | 2 Desember 2026 |
| Dokumen Sumber Kebenaran | `PRD.md` (fungsional, skema, kontrak API) · `DESIGN_SYSTEM.md` (visual, token, `0px` geometry) |
| Logo Disetujui | **Opsi 1 — Tactical P** (Monolithic `45°` Chamfered `P` + Docked `0px` Tactical Gold Bay Bar) |

> [!CAUTION]
> Seluruh aturan di dokumen ini bersifat **mengikat (non-negotiable)** untuk setiap agent maupun engineer pada seluruh fase implementasi. Jika terjadi keraguan spesifikasi, rujuk berurutan: **`AGENT_RULES.md` → `PRD.md` → `DESIGN_SYSTEM.md`**.

---

## 1. Workspace, Environment & Phased Execution Protocol

### 1.1 Source of Truth Protocol
1. **WAJIB membaca sebelum menulis kode:** Sebelum memulai fase baru atau mengubah modul inti, agent WAJIB merujuk kembali pada bagian relevan di `PRD.md`, `DESIGN_SYSTEM.md`, dan `AGENT_RULES.md`.
2. **DILARANG mengarang fitur di luar spesifikasi** (`PRD.md §10`) dan **DILARANG mengubah keputusan arsitektur/visual** tanpa persetujuan eksplisit pengguna.
3. **Penyelarasan kontrak tunggal:**
   - Nama model shift kanonik di Prisma adalah `CashierShift` (`PRD.md §6.2`).
   - Seluruh kalkulasi "hari operasional", `WEEKDAY`/`WEEKEND`, dan tampilan waktu wajib memakai zona waktu **`Asia/Jakarta` (WIB, UTC+7)**; penyimpanan DB tetap UTC (`timestamptz`).
   - Seluruh nominal uang (IDR) dan durasi (menit) wajib disimpan sebagai bilangan bulat (`Int`), tanpa *floating point* dalam perhitungan tagihan.

### 1.2 Isolasi Docker, Database & Port
| Layanan | Konfigurasi Wajib | Larangan |
|---|---|---|
| PostgreSQL 16 (`docker-compose.yml`) | Mapping port host **`5434:5432`** (`DATABASE_URL="postgresql://paddock:paddock@localhost:5434/paddock?schema=public"`) | **DILARANG KERAS** memakai port host `5432` atau `5433` (digunakan proyek lain di host yang sama). |
| Database Test Integrasi | Database terpisah `paddock_test` pada instance PostgreSQL yang sama (`localhost:5434/paddock_test`) | Jangan jalankan uji konkurensi/reset di atas database dev utama. |
| Aplikasi Next.js | Port default **`3000`** (`http://localhost:3000`) | — |
| Validasi Env Startup | Validasi seluruh variabel wajib melalui Zod (`src/lib/env.ts`); aplikasi **harus gagal start** jika `PAYMENT_SIMULATOR_ENABLED=true` saat `MIDTRANS_IS_PRODUCTION=true`. | Dilarang memakai `process.env.*` tanpa validasi pada kode bisnis. |

### 1.3 Disiplin Eksekusi Per Fase (Phased Delivery)
Implementasi WAJIB berjalan bertahap mengikuti **Phased Implementation Roadmap (`PRD.md §11`)**:
- **Fase 1:** Fondasi Next.js, Docker PostgreSQL `5434`, Prisma schema + SQL migrasi custom, seeder dasar, Auth.js + RBAC, layout 4 zona, `PadDockLogo`, helper waktu/uang, state machine + unit test.
- **Fase 2:** Katalog publik (`/` & `/floor-plan` + Unit Detail Drawer + Timeline), Master Data Admin (`/admin/units`, `/admin/games`, `/admin/pricing`, `/admin/fnb`), `/profile`.
- **Fase 3:** Booking Engine (overlap + `FOR UPDATE`), Dynamic Pricing, Midtrans Snap Sandbox + Webhook `SHA-512` + Simulator, Hold Expiration 3 lapis, `TimeLedger` & `/packages`, Digital Pass & QR (`/dashboard`, `/bookings`, `/bookings/[id]`).
- **Fase 4:** Operasional Kasir — `/operator/shift`, `/operator` Live Session Control Board + 6 Action Drawers (Check-In, Walk-In, Smart Extend/Transfer, Open-Tab F&B + Stik Ekstra, Counter Sale, Checkout + Handover Guard), pesan F&B mandiri Customer, `/operator/bookings` (No-Show), `/operator/receipt/[id]` (`58mm`/`80mm`).
- **Fase 5:** Mini-Tournament Single Elimination (`/admin/tournaments`, `/tournaments`, `/tournaments/[id]`, `/operator/tournaments`), Analytics Command Center (`/admin` + Recharts), Audit Shift & Ekspor CSV (`/admin/reports`), seeder lengkap 30 hari, hardening & QA akhir.

**Protokol Berhenti Antar-Fase (WAJIB):**
Setelah satu fase selesai, agent WAJIB:
1. **BERHENTI** — jangan otomatis melompat ke fase berikutnya.
2. Menjalankan seluruh gerbang verifikasi (§7): `npx tsc --noEmit`, `npm run build`, audit `rounded-*`, serta unit/integrasi test terkait fase tersebut.
3. Menyajikan ringkasan file yang dibuat/diubah, hasil verifikasi, dan **langkah pengujian QA singkat** yang bisa dijalankan pengguna.
4. Menunggu persetujuan eksplisit pengguna sebelum memulai fase berikutnya.

---

## 2. Struktur Direktori & Arsitektur Next.js (App Router)

### 2.1 Struktur Folder Wajib

> [!IMPORTANT]
> Di Next.js App Router, folder Route Group `(nama)` **tidak** membentuk segmen URL. Oleh karena itu, rute `/operator/*` dan `/admin/*` berada di dalam sub-folder `operator/` dan `admin/` di bawah route group-nya masing-masing agar tidak bentrok dengan `/`.

```text
paddock/
├─ docker-compose.yml                         # postgres:16, ports: "5434:5432"
├─ .env.example
├─ prisma/
│  ├─ schema.prisma                           # Blueprint lengkap PRD.md §6.2
│  ├─ migrations/                             # Termasuk custom SQL constraints & trigger (PRD.md §6.3)
│  └─ seed.ts                                 # Idempoten (upsert), data demo realistis (§6.3)
├─ src/
│  ├─ app/
│  │  ├─ layout.tsx                           # Root layout: Chakra Petch, Inter, JetBrains Mono
│  │  ├─ globals.css                          # CSS variables & @theme inline (DESIGN_SYSTEM.md §2.3)
│  │  ├─ (public)/
│  │  │  ├─ layout.tsx                        # PublicLayout (Steam/Epic top launcher bar)
│  │  │  ├─ page.tsx                          # / (Landing page + live counter)
│  │  │  ├─ floor-plan/page.tsx               # /floor-plan
│  │  │  ├─ tournaments/page.tsx              # /tournaments
│  │  │  ├─ tournaments/[id]/page.tsx         # /tournaments/:id (Bracket Tree + registrasi)
│  │  │  ├─ login/page.tsx                    # /login (+ 3 Quick Demo Login saat DEMO_MODE)
│  │  │  └─ register/page.tsx                 # /register
│  │  ├─ (customer)/
│  │  │  ├─ layout.tsx                        # CustomerLayout (desktop header + mobile bottom nav + ActiveSessionBanner)
│  │  │  ├─ dashboard/page.tsx                # /dashboard
│  │  │  ├─ booking/new/page.tsx              # /booking/new
│  │  │  ├─ bookings/page.tsx                 # /bookings
│  │  │  ├─ bookings/[id]/page.tsx            # /bookings/:id (Digital Pass + QR + Struk Digital)
│  │  │  ├─ packages/page.tsx                 # /packages (Deposit jam + TimeLedger)
│  │  │  └─ profile/page.tsx                  # /profile
│  │  ├─ (operator)/
│  │  │  ├─ layout.tsx                        # OperatorLayout (compact dark sidebar + shift status topbar)
│  │  │  └─ operator/
│  │  │     ├─ page.tsx                       # /operator (Live Session Control Board)
│  │  │     ├─ bookings/page.tsx              # /operator/bookings (Antrean hari ini + No-Show)
│  │  │     ├─ tournaments/page.tsx           # /operator/tournaments (Meja skor & WO)
│  │  │     ├─ shift/page.tsx                 # /operator/shift (Buka/tutup shift + variance)
│  │  │     └─ receipt/[id]/page.tsx          # /operator/receipt/:id (58mm/80mm PrintLayout)
│  │  ├─ (admin)/
│  │  │  ├─ layout.tsx                        # AdminLayout (compact dark sidebar + admin topbar)
│  │  │  └─ admin/
│  │  │     ├─ page.tsx                       # /admin (Analytics Command Center + Recharts)
│  │  │     ├─ units/page.tsx                 # /admin/units
│  │  │     ├─ games/page.tsx                 # /admin/games
│  │  │     ├─ pricing/page.tsx               # /admin/pricing
│  │  │     ├─ fnb/page.tsx                   # /admin/fnb
│  │  │     ├─ tournaments/page.tsx           # /admin/tournaments
│  │  │     └─ reports/page.tsx               # /admin/reports (Shift, Transaksi, Refund, Audit, CSV, Operator)
│  │  └─ api/
│  │     ├─ auth/[...nextauth]/route.ts       # Auth.js Credentials + JWT
│  │     ├─ webhooks/midtrans/route.ts        # Midtrans Snap webhook (SHA-512 + idempoten)
│  │     ├─ floor-plan/route.ts               # Polling publik (10s, no-store, bebas PII)
│  │     ├─ units/[code]/timeline/route.ts    # Timeline harian unit 10:00–24:00
│  │     ├─ operator/board/route.ts           # Polling board kasir (5s, OPERATOR/ADMIN)
│  │     ├─ tournaments/[id]/bracket/route.ts # Polling bracket ONGOING (15s)
│  │     ├─ admin/reports/export/route.ts     # Streaming CSV export (sanitized, ADMIN)
│  │     └─ cron/expire-holds/route.ts        # Cleanup hold opsional (Bearer CRON_SECRET)
│  ├─ components/
│  │  ├─ ui/                                  # shadcn/ui primitives (WAJIB override rounded-none 0px)
│  │  ├─ brand/logo.tsx                       # Komponen SVG PadDockLogo (Opsi 1 — Tactical P)
│  │  ├─ shared/                              # Badges, CountdownTimer, QrPass, PriceBreakdown, SandboxNotice, dll.
│  │  └─ <domain>/                            # floor-plan/, booking/, operator/, tournament/, admin/
│  ├─ lib/                                    # auth.ts, prisma.ts, env.ts, time.ts, money.ts, rate-limit.ts, errors.ts
│  └─ server/
│     ├─ domain/                              # Fungsi murni tanpa DB (pricing, overlap, bracket, state-machine, csv, signature)
│     ├─ validators/                          # Skema Zod terpusat (aman diimpor server & client)
│     ├─ services/                            # Seluruh logika bisnis, prisma.$transaction, locking, audit
│     └─ actions/                             # Next.js Server Actions ("use server") — thin boundary saja
└─ tests/                                     # Vitest: unit/ & integration/ (konkurensi DB test)
```

### 2.2 Aturan Batas Lapisan (Anti Fat-Controller / Anti Fat-Action)
| Lapisan | Boleh Dilakukan | DILARANG Keras |
|---|---|---|
| **UI (`page.tsx`, Client Components)** | Merender UI, memanggil query read-only dari `services/` (di Server Component), memanggil Server Actions, polling `GET /api/*`. | Memanggil `prisma.*` langsung di `page.tsx` atau komponen UI; menghitung harga final bisnis di browser; mengubah status pembayaran dari callback browser Snap. |
| **`src/server/actions/`** | Hanya 5 langkah: (1) ambil sesi & cek RBAC (`requireRole`), (2) validasi input via `src/server/validators/`, (3) panggil tepat satu fungsi di `src/server/services/`, (4) `revalidatePath(...)`, (5) kembalikan `ActionResult<T>`. | Menulis query `prisma.*`, membuka `prisma.$transaction()`, atau menumpuk logika bisnis/percabangan kompleks di dalam action. |
| **`src/server/services/`** | Satu-satunya pemilik `prisma.*`, `prisma.$transaction()`, `FOR UPDATE`, state machine, audit log, dan aturan bisnis. Menerima parameter `actor: { id: string; role: Role }`. | Mengimpor API React/Next UI (`revalidatePath`, `redirect`, `cookies`). |
| **`src/server/domain/`** | Fungsi deterministik murni (pricing, predikat overlap, bracket generator, state transition map, CSV sanitizer, verifikasi `SHA-512`) agar 100% dapat diuji unit tanpa DB. | I/O, akses DB, atau `new Date()` implisit (terima `now: Date` sebagai parameter). |
| **`src/server/validators/`** | Definisi skema Zod murni (tanpa import server-only / Prisma client) agar bisa dipakai ulang oleh form client dan Server Actions. | Logika query DB di dalam `.refine()` validator. |

### 2.3 Spesifikasi Komponen Brand (`src/components/brand/logo.tsx`)
Komponen `PadDockLogo` mengimplementasikan logo resmi **Opsi 1 — Tactical P** secara inline SVG murni (`0` elemen `<text>`, sudut `0px` + chamfer `45°` paralel):
- **Props wajib:** `variant?: "symbol" | "horizontal"`, `tone?: "dark" | "light" | "mono"`, `accent?: "gold" | "tournament"` (`#F5B800` default; `#8B5CF6` opsional untuk header modul turnamen), `className?: string`.
- **Geometri simbol kanonik (`viewBox="0 0 256 256"`):**
  - Monolit `P` (`fill-rule="evenodd"`): `M24 16 H180 L232 68 V164 H76 V240 H24 Z M76 64 H160 L180 84 V116 H76 Z` (`#F3F4F6` pada latar gelap / `#090A0D` pada latar terang).
  - Blok Bay / Dock (`0px` flush kanan-bawah): `M140 188 H232 V240 H140 Z` (`#F5B800` Tactical Gold pada versi warna; `#090A0D` / `currentColor` pada versi mono).
- Pada varian `horizontal`, sandingkan simbol dengan wordmark **`PAD`** (`#F3F4F6`) + **`DOCK`** (`#F5B800`) dalam `Chakra Petch` `700` uppercase (atau path vektor wordmark `PADDOCK` tanpa ketergantungan font).

---

## 3. Aturan Database, Konkurensi & Integritas Transaksi (Critical)

### 3.0 Urutan Lock Global (Pencegahan Deadlock)
Setiap transaksi yang mengunci lebih dari satu entitas WAJIB mengikuti urutan lock konstan berikut (`PRD.md §5.4`):
1. `Payment`
2. `Tournament`
3. `ConsoleUnit` (diurutkan `id ASC` jika mengunci > 1 unit, mis. saat `transferUnit` atau `publishTournament`)
4. `Booking`
5. `User` (untuk mutasi saldo `TimeLedger`)
6. `MenuItem` (diurutkan `id ASC`, melalui conditional update)

Gunakan timeout transaksi Prisma interaktif `{ timeout: 10_000, maxWait: 5_000 }`. Seluruh raw SQL WAJIB menggunakan tagged template `tx.$queryRaw\`...\`` (parameterized); **`$queryRawUnsafe` dan `$executeRawUnsafe` DILARANG KERAS**.

### 3.1 Atomic Interval Overlap Detection (`SELECT ... FOR UPDATE`)
Berlaku untuk: `createBooking`, `createWalkIn`, `extendSession`, `transferUnit`, `publishTournament`, `updateTournamentSchedule`, dan konfirmasi settlement terlambat.

Di dalam satu `prisma.$transaction(async (tx) => { ... })`:
1. **Row Lock Unit:** Jalankan `SELECT id, status, "isActive" FROM "ConsoleUnit" WHERE id = ${unitId} FOR UPDATE`. Tolak (`UNIT_UNAVAILABLE`) jika `status === 'MAINTENANCE'` atau `!isActive`.
2. **Lazy-Expire Hold Unit:** Ubah booking `PENDING_PAYMENT` dengan `expiresAt <= now()` pada `unitId` tersebut (beserta `Payment` `PENDING`-nya) menjadi `EXPIRED` agar exclusion constraint DB selalu sinkron.
3. **Cek Irisan Interval `[newStart, newEnd)`** dengan predikat `newStart < existingEnd AND newEnd > existingStart` terhadap:
   - **Booking aktif:** `status IN ('CONFIRMED', 'ACTIVE')` atau (`status = 'PENDING_PAYMENT' AND "expiresAt" > now()`), mengecualikan `excludeBookingId` bila extend/transfer. Untuk booking `ACTIVE`, gunakan `GREATEST("endAt", now())` sebagai batas akhir efektif agar sesi **overtime** tidak pernah bisa ditimpa sebelum checkout.
   - **Blok Unit Turnamen (`TournamentUnitBlock`):** yang terhubung ke `Tournament` berstatus `OPEN_REGISTRATION` atau `ONGOING` (mengecualikan `excludeTournamentId` bila mengedit turnamen yang sama).
4. **Defense-in-Depth DB:** Migrasi custom WAJIB memasang exclusion constraint `btree_gist` pada tabel `Booking` (`PRD.md §6.3`). Kode error PostgreSQL `23P01` dipetakan menjadi `SLOT_CONFLICT` (bukan HTTP 500).

### 3.2 Booking & Tournament Slot Hold Expiration
- Setiap record berbayar baru (`Booking`, `TournamentRegistration`, `PackagePurchase`) berstatus `PENDING_PAYMENT` WAJIB diset `expiresAt = new Date(createdAt.getTime() + holdMinutes * 60_000)` (default `15` menit).
- Maksimal `maxActiveHoldsPerUser` (default `2`) hold aktif per pelanggan pada saat bersamaan.
- **Query-time guard (WAJIB pada semua read query):** Seluruh query slot tersedia, floor plan, dan sisa kuota turnamen WAJIB memfilter `NOT (status = 'PENDING_PAYMENT' AND expiresAt <= now())`.
- **Lazy cleanup:** Sediakan `expireStaleHolds()` di `src/server/services/hold.service.ts` yang dijalankan secara oportunistik (throttled maks 1x/60 detik per proses saat polling) serta melalui `POST /api/cron/expire-holds`.

### 3.3 Strict Session State Machine
- Mutasi `Booking.status` HANYA boleh dilakukan melalui satu fungsi terpusat **`transitionBookingStatus(tx, bookingId, fromStatus, toStatus, patch)`** di `src/server/services/booking-state.service.ts` yang memvalidasi peta transisi di `src/server/domain/state-machine.ts`:
  - `PENDING_PAYMENT` → `CONFIRMED` | `CANCELLED` | `EXPIRED`
  - `CONFIRMED` → `ACTIVE` | `CANCELLED` | `NO_SHOW`
  - `ACTIVE` → `COMPLETED`
  - Terminal (`COMPLETED`, `CANCELLED`, `EXPIRED`, `NO_SHOW`) → **tidak ada transisi keluar** (wajib lempar `DomainError("INVALID_TRANSITION")`).
- WAJIB memakai **compare-and-set** (`updateMany({ where: { id: bookingId, status: fromStatus }, data: { status: toStatus, ...patch } })`) dan memeriksa `result.count === 1` untuk mencegah *race condition* dua kasir atau webhook bersamaan.
- Pola validasi transisi & compare-and-set yang sama berlaku untuk `Tournament`, `TournamentRegistration`, `FnbOrder`, `Payment`, `Match`, dan `CashierShift`.

### 3.4 Atomic F&B Stock & Price/Menu Snapshot
- Setiap titik pengurangan stok (**Operator Open-Tab**, **Konfirmasi pesanan mandiri Customer `PENDING_DELIVERY` → `DELIVERED`**, dan **Quick Counter Sale**) WAJIB berjalan di dalam `prisma.$transaction()` dengan urutan `menuItemId ASC` dan conditional update atomik:
  ```ts
  const updated = await tx.menuItem.updateMany({
    where: { id: item.menuItemId, isActive: true, stock: { gte: item.quantity } },
    data: { stock: { decrement: item.quantity } },
  });
  if (updated.count !== 1) throw new DomainError("INSUFFICIENT_STOCK", { menuItemId: item.menuItemId });
  ```
  (Item dengan `stock === null` seperti add-on stik dilewati; CHECK constraint DB `stock IS NULL OR stock >= 0` tetap dipasang).
- Pesanan mandiri Customer (`placeSelfOrder`) **tidak** mengurangi stok saat dibuat; stok berkurang saat Operator mengonfirmasi antar (`DELIVERED`). Void item `DELIVERED` (sebelum checkout, wajib alasan + `AuditLog`) mengembalikan stok secara atomik.
- **Snapshot wajib (immutable):** simpan `hourlyRateSnapshot`, `dayTypeSnapshot`, `zoneCodeSnapshot`, `baseAmount`, `dpAmount` pada `Booking`; `unitPriceSnapshot`/`hourlyRateSnapshot` pada `BookingCharge`; `nameSnapshot` & `unitPriceSnapshot` pada `FnbOrderItem`; `minutesSnapshot` & `priceSnapshot` pada `PackagePurchase`; `feeSnapshot` pada `TournamentRegistration`. Laporan historis dilarang membaca harga master terkini.

### 3.5 Append-Only `TimeLedger` (Prepaid Playtime Balance)
- **DILARANG** memanggil `tx.timeLedger.update(...)` atau `tx.timeLedger.delete(...)` di kode mana pun; migrasi DB WAJIB memasang trigger `time_ledger_no_update` (`PRD.md §6.3`).
- Semua mutasi saldo (`PURCHASE` +, `USAGE` −, `REFUND` +) wajib melalui `mutateTimeLedger(tx, ...)` yang:
  1. Mengunci baris `User` (`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`).
  2. Menghitung saldo aktual `SUM(minutes)` dari `TimeLedger`.
  3. Untuk `USAGE`, memvalidasi `currentBalance >= requiredMinutes` (jika tidak → `INSUFFICIENT_BALANCE`).
  4. Menyisipkan baris baru dengan `balanceAfter = currentBalance + deltaMinutes`.
- Idempotensi mutasi dijaga oleh partial unique index per referensi (`bookingId`, `packagePurchaseId`, `registrationId`).

### 3.6 Single-Elimination Bracket Progression Engine
- Validasi kapasitas registrasi turnamen WAJIB mengunci baris `Tournament` (`FOR UPDATE`) dan menghitung `CONFIRMED` + `PENDING_PAYMENT` belum expired (`< capacity`, dengan `capacity ∈ {4, 8, 16}`).
- **Generate Bracket (`closeRegistrationAndGenerateBracket`):** dijalankan dalam satu transaksi atomik:
  1. Lock `Tournament` (`OPEN_REGISTRATION`), expire seluruh registrasi `PENDING_PAYMENT` tersisa.
  2. Ambil peserta `CONFIRMED` (minimal `2` peserta), hitung `bracketSize` (pangkat dua terkecil `≥ n`, maks `capacity`), lakukan Fisher–Yates shuffle menggunakan `crypto.randomInt` untuk menetapkan `seed 1..n`.
  3. Tempatkan `BYE` secara deterministik menggunakan urutan seed standar (`order(2)=[1,2]`, `order(2k)=flatMap(order(k), s => [s, 2k+1-s])`) sehingga `BYE` tersebar seimbang pada kedua sisi pohon.
  4. Bentuk seluruh node `Match` dari Final mundur ke Babak 1 lengkap dengan `nextMatchId` & `nextSlot` (`TOP`/`BOTTOM`), lalu otomatis majukan seluruh penerima `BYE` ke Babak 2. Ubah status turnamen → `ONGOING`.
- **Pengesahan Skor & WO (`recordMatchResult`):** hanya untuk match berstatus `READY`; mode `NORMAL` menolak skor seri (`scoreA === scoreB`); mode `WALKOVER` menetapkan pemenang tanpa skor. Secara atomik ubah match → `COMPLETED`, isi slot `nextSlot` pada `nextMatchId` (dan ubah ke `READY` bila kedua slot terisi), serta tutup turnamen → `COMPLETED` (isi `championRegistrationId` & `runnerUpRegistrationId`) saat Final selesai.
- **Koreksi Admin (`correctMatchResult`):** hanya `ADMIN`, wajib alasan (`AuditLog`), dan ditolak (`CORRECTION_LOCKED`) jika `nextMatch` sudah `COMPLETED`.

### 3.7 Shift Cash Drawer & Controller Handover Guard
- **Shift Guard:** Seluruh mutasi kasir transaksional (check-in, walk-in, extend, transfer unit, open-tab/antar/void F&B, quick counter sale, checkout, no-show) WAJIB memverifikasi keberadaan `CashierShift` berstatus `OPEN` milik operator aktif (atau `ADMIN` yang mengambil alih shift terbuka — hanya 1 shift `OPEN` secara global melalui partial unique index `cashier_shift_single_open`). Jika tidak ada → lempar `SHIFT_NOT_OPEN`.
- **Tutup Shift:** Menghitung `expectedCash = openingCash + Σ CASH SETTLED(shiftId)`, `variance = actualCash - expectedCash`, `nonCashTotal = Σ QRIS_SIM(shiftId) + Σ MIDTRANS settled dalam [openedAt, closedAt)`. Jika `variance !== 0`, `closingNote` WAJIB diisi. Shift `CLOSED` bersifat immutable.
- **Controller Handover Guard:** `checkoutSession` WAJIB menolak transaksi jika:
  1. Masih ada `FnbOrder` berstatus `PENDING_DELIVERY` pada booking tersebut (`PENDING_ORDERS_EXIST`), ATAU
  2. `controllersVerified !== true` (yaitu operator belum mencentang kelengkapan seluruh `includedControllers + extraControllers`, **dan** belum melengkapi laporan pengembalian sebagian/rusak lengkap dengan `controllersReturned`, `handoverNote` wajib, serta `penaltyAmount ≥ 0` → `HANDOVER_REQUIRED`).

---

## 4. Aturan Keamanan, RBAC & Midtrans Webhook

### 4.1 Server-Side RBAC & Anti-IDOR
- **Dua lapis otorisasi wajib:**
  1. `src/middleware.ts` melindungi akses rute sesuai Route Access Matrix (`PRD.md §3.4`).
  2. **Setiap** Server Action dan Route Handler non-publik WAJIB memanggil `const actor = await requireRole(["..."])` (memverifikasi JWT + memastikan `user.isActive === true`).
- **Anti-IDOR:** Setiap aksi atau query pelanggan atas `Booking`, `Payment`, `FnbOrder`, atau `TournamentRegistration` WAJIB memverifikasi `record.userId === actor.id`; jika bukan pemiliknya, kembalikan `NOT_FOUND` (jangan bocorkan keberadaan ID).
- **Kebersihan payload:** Jangan pernah menyertakan `passwordHash` dalam `select` Prisma; endpoint publik (`/api/floor-plan`, `/api/units/[code]/timeline`, `/api/tournaments/[id]/bracket`) DILARANG memuat PII (email, nomor WA, kode booking).
- **Safe redirect:** `callbackUrl` pada login/register wajib dimulai dengan `/` tunggal (tolak `//...`, `http://`, `https://`).
- **Rate limiting:** Terapkan rate limiter untuk login, register, `createBooking`, dan `placeSelfOrder` (`PRD.md §9.1`).

### 4.2 Validasi Input Zod
- Semua argumen Server Actions, body JSON Route Handlers, dan query params WAJIB diparsing lewat `.safeParse()` menggunakan skema di `src/server/validators/`.
- Gagal validasi mengembalikan `{ success: false, code: "VALIDATION_ERROR", error: "...", fieldErrors }` tanpa pernah menyentuh Prisma.

### 4.3 Midtrans Snap Sandbox & Webhook Security
- **Keremajaan Kunci:** `MIDTRANS_SERVER_KEY` hanya boleh dibaca di modul server (`src/server/services/midtrans.service.ts` / route handler webhook) dan **TIDAK PERNAH** diekspos ke client atau dicetak di log.
- **Verifikasi Signature `POST /api/webhooks/midtrans`:**
  ```ts
  const expected = crypto
    .createHash("sha512")
    .update(`${order_id}${status_code}${gross_amount}${env.MIDTRANS_SERVER_KEY}`)
    .digest("hex");
  // WAJIB bandingkan dengan crypto.timingSafeEqual (buffer panjang sama)
  ```
  - Signature tidak cocok → HTTP `403` (`INVALID_SIGNATURE`), log peringatan, tanpa menyentuh DB.
  - `order_id` tidak ditemukan → HTTP `404`.
  - `Math.round(Number(gross_amount)) !== payment.amount` → HTTP `400` + catat `AuditLog`, jangan memproses.
- **Idempotensi Wajib:** `applyPaymentResult(orderId, normalizedStatus, rawPayload)` mengunci baris `Payment` (`SELECT ... FROM "Payment" WHERE "orderId" = ${orderId} FOR UPDATE`). Jika `payment.status` sudah final (`SETTLED`, `EXPIRED`, `CANCELLED`, `FAILED`, `REFUND_DUE`, `REFUNDED`), segera kembalikan HTTP `200 OK` (`{ ok: true, idempotent: true }`) **tanpa** memproses ulang konfirmasi booking, penambahan `TimeLedger`, maupun kuota turnamen.
- **Jalur Bersama (`applyPaymentResult`):**
  1. Webhook `POST /api/webhooks/midtrans`.
  2. `syncPaymentStatus` (Server Action memanggil Midtrans Status API — fallback lokal tanpa tunnel).
  3. **Mode Demo Simulator:** Tombol *"Simulate Payment Success (Demo)"* dan Server Action `simulatePaymentSuccess` HANYA aktif apabila `NODE_ENV !== "production"` **atau** `NEXT_PUBLIC_MIDTRANS_SANDBOX === "true"` **dan** `PAYMENT_SIMULATOR_ENABLED === "true"` (serta `MIDTRANS_IS_PRODUCTION !== "true"`). Simulator WAJIB memanggil `applyPaymentResult()` yang sama persis dengan webhook dan menandai `Payment.isSimulated = true`.

### 4.4 Sanitasi Ekspor CSV (Anti CSV Formula Injection)
- Helper `escapeCsvCell(value: unknown)` di `src/server/domain/csv.ts` WAJIB dijalankan pada **setiap sel** ekspor CSV (`/api/admin/reports/export`):
  1. Ubah ke string; jika karakter pertama cocok dengan `/^[=+\-@\t\r]/`, tambahkan prefix tanda kutip tunggal (`'`).
  2. Gandakan tanda kutip ganda (`"` → `""`) dan bungkus sel dalam `"..."`.
  3. Tambahkan UTF-8 BOM (`\uFEFF`) di awal stream agar Excel/Sheets membaca karakter & format dengan benar.

---

## 5. Aturan Kepatuhan Design System & Anti-AI-Slop (Strict `0px`)

### 5.1 Zero Border-Radius (`0px` Everywhere)
- `--radius: 0px` wajib dikunci pada `src/app/globals.css`.
- **DILARANG KERAS** memakai `rounded`, `rounded-xs`, `rounded-sm`, `rounded-md`, `rounded-lg`, `rounded-xl`, `rounded-2xl`, atau `rounded-full` di seluruh `src/` — termasuk avatar, badge, dot indikator status (gunakan kotak `w-2 h-2 rounded-none`), checkbox, switch, progress bar, dialog, sheet, tooltip, toast, skeleton loader, dan batang grafik Recharts (`radius={[0, 0, 0, 0]}`).
- Setiap komponen yang di-generate oleh `npx shadcn@latest add ...` WAJIB segera di-audit dan di-override seluruh `rounded-*`-nya menjadi `rounded-none` serta dihapus seluruh `shadow-*`-nya sesuai `DESIGN_SYSTEM.md §4`.

### 5.2 Steam / Epic Dark Surface & Token Discipline
- Gunakan **hanya** token resmi dari `DESIGN_SYSTEM.md §2`:
  - Surfaces: `#090A0D` (canvas), `#12141A` (surface), `#191C24` (elevated), `#0E1015` (inset).
  - Borders: `#1F232E` (subtle), `#262A36` (default), `#3A4052` (strong).
  - Text: `#F3F4F6` (primary), `#9CA3AF` (secondary), `#6B7280` (muted — **khusus** placeholder & disabled; dilarang untuk label wajib baca atau pesan error).
  - Accents: `#F5B800` / hover `#FFD026` (Tactical Gold, teks di atasnya wajib `#090A0D` bold), `#8B5CF6` (Electric Ultraviolet — khusus modul Mini-Tournament & tag VIP Room).
  - Semantic states (`#10B981`, `#F5B800`, `#F97316`, `#F43F5E`): **hanya** untuk `border-l-4`, kotak indikator, teks/ikon, border `1px`, atau tint latar badge maks `14%` — bukan latar penuh kartu.
- **Anti-AI-Slop:** **DILARANG** memakai `backdrop-blur`, `shadow-md`/`shadow-lg`/`shadow-xl`/`shadow-2xl`, outer neon glow, atau gradasi pelangi.
- **Non-color redundancy:** Setiap status unit, booking, match, dan alert timer wajib menyertakan **ikon Lucide + teks label** (bukan warna saja).
- **QR Code readability:** `qrcode.react` pada `QrPass` WAJIB berada di dalam kotak putih murni `bg-[#FFFFFF] p-3 rounded-none` (`fgColor="#090A0D"`) agar selalu terbaca scanner.
- **Ergonomi Kasir & Thermal Print:** Seluruh tombol aksi di `/operator` wajib `min-h-[44px]`; `/operator/receipt/[id]` wajib menerapkan `@media print` hitam-putih murni (`58mm`/`80mm`) dengan `.no-print` tersembunyi.

### 5.3 Typography & Tabular Numbers
- Muat `Chakra Petch` (600, 700), `Inter` (400, 500, 600), dan `JetBrains Mono` (500, 600, 700) via `next/font/google` di `src/app/layout.tsx`.
- Kelas **`font-mono tabular-nums` WAJIB** pada seluruh: live countdown timer (`01:24:59`), overtime (`+00:12:05`), slot jam (`14:00–16:00`), saldo menit paket jam, kode booking (`PADD-XXXX`), seluruh nilai Rupiah (`Rp 25.000`), selisih shift kasir (`variance`), dan skor turnamen.

### 5.4 Single-Elimination Bracket Connector
- Garis penghubung antar babak pada `BracketTree` WAJIB menggunakan **garis ortogonal siku tajam `90°`** (`1px` jalur biasa `#262A36`, `2px` jalur pemenang `#8B5CF6`, `2px` jalur juara `#F5B800`) melalui SVG `<path>` perintah `H`/`V` atau border CSS siku — **DILARANG** kurva Bézier melengkung maupun sudut membulat.

---

## 6. Standar Kode TypeScript, Error Handling & Seeder Demo

### 6.1 TypeScript Strictness
- `tsconfig.json` wajib `"strict": true`.
- **DILARANG KERAS** memakai `any`, `@ts-ignore`, `@ts-nocheck`, atau `@ts-expect-error` tanpa komentar alasan yang sangat kuat (untuk library pihak ketiga tanpa tipe).
- Gunakan tipe turunan Prisma (`Prisma.TransactionClient`, enum Prisma, `Prisma.BookingGetPayload<...>`) dan inferensi Zod (`z.infer<typeof schema>`).

### 6.2 Kontrak Error Handling & Return Type Terstruktur
Seluruh Server Actions mengembalikan tipe seragam berikut (`src/lib/errors.ts`):

```ts
export type ActionResult<T> =
  | { success: true; data: T }
  | {
      success: false;
      error: string;                           // Pesan ramah pengguna (Bahasa Indonesia)
      code: ErrorCode;                         // Kode standar PRD.md §7.2 (SLOT_CONFLICT, SHIFT_NOT_OPEN, ...)
      details?: Record<string, unknown>;       // Data kontekstual (mis. daftar unit alternatif transfer)
      fieldErrors?: Record<string, string[]>;  // Error per field dari Zod
    };
```

- Lapisan `services/` melempar `new DomainError(code, message, details)`.
- Helper `handleActionError(err)` di lapisan `actions/` menangkap `DomainError`, memetakan error constraint PostgreSQL/Prisma (`P2002` unique → kode domain relevan, `23P01` exclusion → `SLOT_CONFLICT`, `23514` check → `VALIDATION_ERROR`), mencatat error tak terduga ke log terstruktur (tanpa membocorkan stack trace / secret ke client), dan mengembalikan `INTERNAL_ERROR`.

### 6.3 Standar Database Seeder (`prisma/seed.ts`)
Seeder WAJIB bersifat **idempoten** (aman dijalankan berulang via `upsert` atau `TRUNCATE ... CASCADE` pada `npm run db:reset` — ingat trigger append-only melarang `DELETE` baris individual pada `TimeLedger`), deterministik, serta **relatif terhadap waktu eksekusi** agar kondisi demo "hari ini" selalu relevan:

1. **Akun Demo (password seragam `paddock123`, terhubung ke 3 tombol Quick Demo Login saat `DEMO_MODE=true`):**
   - `customer@paddock.test` (Dimas Pratama — saldo paket jam aktif, booking `CONFIRMED` & `ACTIVE`, terdaftar turnamen)
   - `operator@paddock.test` (Sari Wulandari — memiliki 1 `CashierShift` `OPEN` dengan beberapa transaksi)
   - `admin@paddock.test` (Hendra Gunawan — pemilik lounge)
   - Ditambah pelanggan & operator pendukung realistis untuk mengisi bracket turnamen & histori.
2. **Unit Konsol (minimal 8 unit — target penuh 15 unit sesuai `PRD.md §9.8`):** tersebar di 3 zona (`Regular PS4`, `Regular PS5`, `VIP Room`), lengkap dengan koordinat `gridRow`/`gridCol`, spesifikasi layar, jumlah stik, dan **minimal 1 unit berstatus `MAINTENANCE`**.
3. **Katalog Game (minimal 10 game populer):** mencakup *EA FC 27*, *Tekken 8*, *NBA 2K26*, *eFootball*, *GTA V*, *Gran Turismo 7*, *Mortal Kombat 1*, *Street Fighter 6*, *It Takes Two*, *Spider-Man 2*, dll. lengkap dengan mapping `UnitGame` yang realistis (judul eksklusif PS5 hanya di unit PS5/VIP).
4. **Pricing & F&B:** Aturan tarif `WEEKDAY` & `WEEKEND` per zona, paket durasi hemat (termasuk Paket 3 Jam & Paket Begadang `22:00–06:00`), paket deposit jam (`5 jam`, `10 jam`, `20 jam`), serta katalog `MenuItem` (Makanan, Minuman, dan 1 Add-on Ekstra Stik `isControllerAddon = true`) lengkap dengan stok awal (termasuk sampel stok menipis `≤ 5` dan stok `0`).
5. **Data Operasional & Turnamen Siap Uji:**
   - Sampel booking hari ini mencakup `ACTIVE` (termasuk 1 peringatan `< 10 menit`, 1 `OVERTIME`, 1 dengan pesanan F&B `PENDING_DELIVERY`), `CONFIRMED` mendatang (siap check-in & skenario bentrok extend), 1 melewati grace period (siap uji `NO_SHOW`), `PENDING_PAYMENT` aktif (siap uji simulator), dan `COMPLETED`.
   - 1 `CashierShift` `OPEN` (plus histori shift `CLOSED` dengan sampel `variance ≠ 0` pada Fase 5).
   - Minimal 1 mini-turnamen aktif (`ONGOING` dengan bracket berisi `BYE` & match `READY` siap input skor/WO) + 1 turnamen `OPEN_REGISTRATION` dengan blok unit aktif.

---

## 7. Definition of Done & Checklist QA Per Fase

Sebelum menyatakan sebuah fase selesai dan meminta review pengguna, **seluruh 5 gerbang wajib di bawah harus LULUS**:

1. **Type Safety:** `npx tsc --noEmit` lulus dengan **`0` error** (dan `0` pemakaian `any` / `@ts-ignore` ilegal).
2. **Production Build:** `npm run build` lulus tanpa error kompilasi maupun static/dynamic route error Next.js.
3. **Zero-Radius & Anti-Slop Audit:**
   - Pencarian `rounded-(?!none)` di `src/` menghasilkan **`0` temuan**.
   - Pencarian `backdrop-blur|shadow-(md|lg|xl|2xl)|bg-gradient` di `src/` menghasilkan **`0` temuan**.
   - Tidak ada panggilan `prisma.` di luar `src/server/services/`, `src/lib/prisma.ts`, dan `prisma/seed.ts`.
4. **Uji Fungsional & Konkurensi Kritikal (Positif + Negatif/Bentrok):**
   - *Fase 1:* DB `localhost:5434` hidup, migrasi custom (exclusion constraint, CHECK, trigger `TimeLedger`) aktif, RBAC menolak akses lintas role, unit test state machine & waktu WIB lulus.
   - *Fase 2:* Filter floor plan & game terinstal akurat, payload publik bebas PII, toggle maintenance ditolak saat unit `ACTIVE`.
   - *Fase 3:* Uji integrasi **20 booking paralel → tepat 1 sukses**, webhook signature salah → `403`, webhook duplikat → `200` idempoten tanpa dobel ledger, hold 15 menit melepas slot, unit test pricing lulus.
   - *Fase 4:* Uji integrasi **stok F&B paralel** tidak pernah minus, walk-in vs booking online paralel → 1 sukses, extend bentrok menolak & memberi alternatif transfer, checkout ditolak tanpa `controllersVerified` atau saat ada `PENDING_DELIVERY`, tutup shift menghitung `variance` akurat, struk `58mm`/`80mm` bersih pada print preview.
   - *Fase 5:* Uji integrasi **registrasi paralel slot terakhir → 1 sukses**, unit test bracket generator untuk semua `n` (`2..16`) & `BYE`, progresi skor & WO hingga `COMPLETED`, koreksi admin terkunci bila babak selanjutnya selesai, CSV lolos uji formula injection (`=`, `+`, `-`, `@`).
5. **Laporan Penutup Fase:** Sertakan daftar file berubah, hasil perintah verifikasi aktual, dan 3–5 langkah QA manual singkat untuk pengguna.

---

## 8. Explicit Non-Goals & Scope Guardrails

Agent **DILARANG** mengimplementasikan fitur di luar cakupan berikut (`PRD.md §10`):
1. Sewa konsol bawa pulang harian (tanpa upload KTP, kurir, atau denda keterlambatan harian).
2. POS ritel penuh (tanpa barcode produk, varian SKU, harga grosir, retur, atau purchase order supplier).
3. Integrasi hardware IoT pemutus listrik TV otomatis.
4. Format turnamen selain Single Elimination 1v1 (`4`/`8`/`16`), sistem tim/clan, atau live chat.
5. Integrasi Midtrans Refund API otomatis, multi-cabang/multi-tenant, notifikasi WA/email/OTP, login sosial, WebSocket/SSE, scan QR lewat kamera browser, atau fitur akuntansi/pajak.

**Aturan Eskalasi:** Jika ditemukan konflik antara kebutuhan teknis dan kontrak di dokumen ini (misalnya constraint migrasi atau perilaku library versi terbaru), **berhenti dan laporkan opsi singkat ke pengguna** daripada mengambil jalan pintas yang melanggar aturan keamanan, konkurensi, atau geometri `0px`.
