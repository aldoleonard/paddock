# PadDock — Product Requirements Document (PRD)

| Atribut | Nilai |
|---|---|
| Produk | **PadDock** — Console Gaming Lounge Booking, Live Floor-Plan, Session Billing & Mini-Tournament System |
| Versi Dokumen | 1.0 — Draft untuk Review |
| Tanggal | 2 Desember 2026 |
| Status | Menunggu persetujuan pemilik produk sebelum implementasi dimulai |
| Dokumen Terkait | `DESIGN_SYSTEM.md` (menunggu referensi UI), `AGENT_RULES.md` |
| Zona Waktu Bisnis | `Asia/Jakarta` (WIB, UTC+7, tanpa DST) |
| Mata Uang | Rupiah (IDR), disimpan sebagai bilangan bulat (`Int`) tanpa desimal |

**Konvensi dokumen**

- **WAJIB / HARUS** = requirement yang tidak boleh dilanggar. **SEBAIKNYA** = rekomendasi kuat. **OPSIONAL** = boleh ditunda.
- ID requirement: `FR-<ZONA>-<NN>` (Functional Requirement), `BR-<DOMAIN>-<NN>` (Business Rule), `EC-<DOMAIN>-<NN>` (Edge Case), `NFR-<KATEGORI>-<NN>`.
- Nilai seperti "15 menit", "2 jam", "50%" adalah **default yang dapat dikonfigurasi** melalui tabel `Setting` (lihat §4.0), kecuali disebut tetap.
- Semua timestamp disimpan dalam UTC (`timestamptz`), semua logika bisnis "hari", "jam buka", dan "weekend" dihitung dalam WIB.

---

## Daftar Isi

1. [Executive Summary & Product Positioning](#1-executive-summary--product-positioning)
2. [Problem Statement & Business Objectives](#2-problem-statement--business-objectives)
3. [Target Personas & RBAC Permission Matrix](#3-target-personas--rbac-permission-matrix)
4. [Functional Requirements](#4-functional-requirements)
5. [Technical Architecture & Engineering Specifications](#5-technical-architecture--engineering-specifications)
6. [Database Schema Blueprint](#6-database-schema-blueprint)
7. [API / Server Actions & Webhook Contract Overview](#7-api--server-actions--webhook-contract-overview)
8. [Page & Component Structural Inventory](#8-page--component-structural-inventory)
9. [Non-Functional Requirements](#9-non-functional-requirements)
10. [Explicit Non-Goals (Out of Scope)](#10-explicit-non-goals-out-of-scope)
11. [Phased Implementation Roadmap](#11-phased-implementation-roadmap)
- [Lampiran A — Asumsi Default & Pertanyaan Terbuka](#lampiran-a--asumsi-default--pertanyaan-terbuka)
- [Lampiran B — Glosarium](#lampiran-b--glosarium)

---

## 1. Executive Summary & Product Positioning

### 1.1 Ringkasan

PadDock adalah aplikasi web full-stack untuk **gaming lounge konsol yang menyewakan unit main di tempat secara per jam** (PS4, PS5, VIP Room), termasuk paket durasi panjang/begadang di tempat dan mini-turnamen akhir pekan. PadDock menggantikan buku catatan, chat manual, dan spreadsheet dengan satu sistem yang mencakup:

1. **Interactive Floor Plan real-time** — siapa pun dapat melihat unit mana yang kosong, sedang dipakai (dan kapan selesai), segera dibooking, atau sedang maintenance, lengkap dengan filter game terinstal.
2. **Booking online anti-bentrok** — reservasi slot waktu dengan deteksi tumpang tindih interval yang atomik (row locking PostgreSQL) terhadap booking lain *dan* blok unit turnamen.
3. **Session Billing kasir** — check-in QR, quick walk-in dengan batas durasi aman, live countdown, smart extend / pindah unit, open-tab F&B yang menempel ke sesi, quick counter sale untuk penonton, checklist pengembalian stik, dan struk thermal.
4. **Pembayaran digital** — Midtrans Snap (Sandbox) untuk DP/pelunasan booking, pembelian paket deposit jam, dan biaya turnamen, dengan webhook terverifikasi `SHA-512` yang idempoten; plus Saldo Paket Jam (ledger menit append-only).
5. **Mini-Tournament Single Elimination** — pendaftaran dengan kuota atomik, auto-blocking unit, generator bracket dengan `BYE`, input skor & walkover, progresi otomatis hingga juara.
6. **Kontrol pemilik** — rekonsiliasi shift kasir (selisih laci), dashboard analitik omzet/okupansi/peak hours, audit transaksi, dan ekspor CSV aman.

### 1.2 Positioning Statement

> **Untuk** pemilik gaming lounge konsol skala kecil–menengah (5–30 unit) **yang** kehilangan pendapatan karena jadwal bentrok, durasi bocor, F&B tak tercatat, dan selisih kas, **PadDock adalah** sistem booking + kasir sesi + turnamen lounge **yang** menjamin nol double-booking dan menyatukan sewa unit, F&B, dan turnamen dalam satu tagihan sesi. **Berbeda dari** aplikasi POS ritel umum atau aplikasi rental konsol bawa pulang, PadDock dirancang khusus untuk **pemakaian unit di tempat berbasis waktu**.

### 1.3 Value Proposition per Peran

| Peran | Nilai Utama |
|---|---|
| Guest | Tahu unit & game yang tersedia sebelum datang, tanpa chat manual. |
| CUSTOMER | Booking dari HP dalam < 1 menit, bayar DP/saldo jam, check-in cukup tunjukkan QR, pesan F&B dari kursi, ikut turnamen. |
| OPERATOR | Satu layar kontrol untuk semua unit: timer, check-in, walk-in aman, extend/pindah unit, F&B, checkout dengan tagihan akurat otomatis. |
| ADMIN | Visibilitas penuh atas omzet (sewa vs F&B), okupansi, jam sibuk, no-show, dan selisih kas per shift. |

### 1.4 Pilar Produk

| Pilar | Cakupan |
|---|---|
| P1 — Visibility | Landing page, floor plan live, unit detail, portal turnamen publik. |
| P2 — Booking Integrity | Overlap engine atomik, slot hold 15 menit, state machine, pricing dinamis, Midtrans + saldo jam. |
| P3 — Session Operations | Control board, check-in, walk-in, extend/transfer, open-tab F&B, counter sale, checkout, no-show, struk. |
| P4 — Tournament | CRUD turnamen, unit blocking, registrasi berkuota, bracket engine (BYE/WO), meja skor, koreksi admin. |
| P5 — Owner Control | Shift reconciliation, analytics command center, audit & laporan, ekspor CSV. |

### 1.5 Metrik Keberhasilan Produk

| Metrik | Target |
|---|---|
| Insiden double-booking (termasuk bentrok dengan turnamen) | **0** (dibuktikan uji konkurensi, lihat NFR-CON) |
| Waktu check-in booking online oleh kasir | ≤ 30 detik dari scan/ketik kode |
| Waktu checkout sesi (termasuk checklist stik) | ≤ 60 detik |
| Waktu customer menyelesaikan booking (pilih unit → bayar) | ≤ 90 detik |
| Shift yang ditutup dengan variance tercatat | 100% |
| Stok F&B bernilai negatif | 0 (dijamin constraint DB) |
| Generate bracket 16 peserta | < 1 detik, satu transaksi atomik |

---

## 2. Problem Statement & Business Objectives

### 2.1 Rumusan Masalah

| # | Masalah | Dampak Bisnis |
|---|---|---|
| M1 | **Ketidakpastian ketersediaan unit & game.** Pelanggan harus datang/chat manual untuk menanyakan unit PS4/PS5/VIP mana yang kosong, kapan selesai, dan apakah game tertentu terinstal. | Beban chat operator tinggi, calon pelanggan batal datang, unit kosong tidak terjual. |
| M2 | **Double booking & konflik walk-in.** Pencatatan manual menyebabkan tumpang tindih jam, terutama saat walk-in minta extend padahal unit sudah dibooking online 30 menit lagi atau dipakai turnamen. | Konflik dengan pelanggan, reputasi buruk, refund. |
| M3 | **Kebocoran durasi, tarif dinamis, F&B, shift kasir & aset stik.** Kombinasi tarif (weekday/weekend, regular/VIP, paket), F&B selama main, selisih laci, dan kelengkapan stik DualSense dihitung manual. | Pendapatan bocor, stik hilang, selisih kas tanpa jejak. |
| M4 | **Turnamen lounge manual.** Pendaftaran, blokir unit, bracket, dan skor memakai kertas/spreadsheet terpisah. | Over-kuota peserta, unit turnamen terlanjur dibooking, bagan salah. |
| M5 | **Minim data utilisasi.** Pemilik tidak tahu jam sibuk, okupansi per konsol, dan pemisahan omzet sewa vs F&B. | Keputusan harga/jumlah unit/jam buka tanpa data. |

### 2.2 Tujuan Bisnis & Keterlacakan

| Tujuan | Menjawab | Fitur Kunci | Indikator |
|---|---|---|---|
| T1 — Floor plan real-time dengan filter tipe konsol & game terinstal | M1 | `/floor-plan`, Unit Detail Drawer, counter "X Unit Tersedia" | Status unit di layar publik selisih ≤ 10 detik dari kondisi DB |
| T2 — Zero double-booking via deteksi overlap atomik + row locking, termasuk blok turnamen | M2, M4 | Overlap engine (§5.5), slot hold (§5.6), walk-in max safe duration, smart extend/transfer | 0 bentrok pada uji 20 request paralel |
| T3 — Otomatisasi siklus sesi: hold 15 menit → bayar (Midtrans/saldo) → check-in QR → countdown → extend/transfer → open-tab F&B → checklist stik → struk thermal | M2, M3 | Booking flow, state machine, control board, checkout guard | Tagihan dihitung sistem 100%, tanpa kalkulator manual |
| T4 — Modul Mini-Tournament Single Elimination terintegrasi | M4 | Registrasi berkuota atomik, unit blocking, bracket engine BYE/WO, meja skor | Tidak ada over-kuota; bracket selalu valid hingga juara |
| T5 — Rekonsiliasi shift kasir & dashboard analitik | M3, M5 | Buka/tutup shift, variance, `/admin` KPI + Recharts, `/admin/reports` | Setiap shift memiliki variance; KPI tersedia real-time |

---

## 3. Target Personas & RBAC Permission Matrix

### 3.1 Persona

| Persona | Profil | Perangkat | Tujuan | Frustrasi Saat Ini |
|---|---|---|---|---|
| **Guest** — "Raka, calon pengunjung" | Pelajar/mahasiswa, belum punya akun | HP | Cek unit kosong & game yang ada sebelum berangkat | Harus chat dan menunggu balasan |
| **CUSTOMER** — "Dimas, gamer reguler" (15–35 th) | Main 2–3x/minggu, sering bawa teman, ikut turnamen EA FC | HP (utama), desktop | Booking cepat, pakai saldo jam hemat, pesan makanan tanpa ke kasir, lihat jadwal match | Datang tapi unit penuh; tagihan F&B tidak jelas |
| **OPERATOR** — "Sari, kasir shift malam" (18–35 th) | Menjaga 15 unit sendirian saat ramai | Desktop/tablet di meja kasir | Melihat semua timer sekaligus, memproses walk-in/extend tanpa bentrok, checkout cepat & akurat | Lupa sesi overtime, salah hitung tarif weekend, stik hilang |
| **ADMIN** — "Pak Hendra, pemilik lounge" (25–50 th) | Mengelola 1 lokasi, kadang tidak di tempat | Desktop | Memantau omzet, okupansi, selisih kas; menyelenggarakan turnamen | Tidak tahu jam sibuk, selisih kas tanpa jejak |

### 3.2 Model Peran

- Tiga role tersimpan di DB: `CUSTOMER`, `OPERATOR`, `ADMIN`. `GUEST` = request tanpa sesi login (bukan record DB).
- **Hierarki akses rute:** `ADMIN` ⊇ `OPERATOR` untuk rute `/operator/*` (pemilik boleh mengambil alih kasir). `ADMIN` dan `OPERATOR` **tidak** memakai rute pelanggan (`/dashboard`, `/booking/*`, `/bookings/*`, `/packages`) — akun staf bukan akun pelanggan.
- Registrasi publik (`/register`) **selalu** menghasilkan role `CUSTOMER`. Akun `OPERATOR` dibuat oleh `ADMIN` (atau seeder). Akun `ADMIN` hanya dari seeder.
- Otorisasi WAJIB ditegakkan di dua lapis: (1) middleware rute, (2) guard di setiap Server Action / Route Handler (`requireRole`, plus cek kepemilikan resource untuk mencegah IDOR).

### 3.3 Permission Matrix (Kapabilitas)

Legenda: ✅ diizinkan · 🔸 diizinkan terbatas (lihat catatan) · — tidak diizinkan

| Kapabilitas | Guest | CUSTOMER | OPERATOR | ADMIN |
|---|:-:|:-:|:-:|:-:|
| Lihat landing page, floor plan, unit detail, daftar game per unit | ✅ | ✅ | ✅ | ✅ |
| Lihat daftar & bracket turnamen publik | ✅ | ✅ | ✅ | ✅ |
| Pilih slot & mulai checkout booking | 🔸 (dialihkan ke `/login`, pilihan slot disimpan) | ✅ | — | — |
| Buat booking online, bayar DP/lunas (Midtrans) atau potong saldo jam | — | ✅ | — | — |
| Lihat Digital Pass & riwayat booking **milik sendiri** | — | ✅ | — | — |
| Batalkan booking milik sendiri (dalam batas waktu) | — | 🔸 (≥ cutoff, §4.3.4) | — | — |
| Beli paket deposit jam, lihat ledger menit milik sendiri | — | ✅ | — | — |
| Pesan F&B mandiri ke sesi `ACTIVE` milik sendiri | — | ✅ | — | — |
| Daftar / batal daftar turnamen | — | 🔸 (batal hanya sebelum bracket di-generate) | — | — |
| Edit profil & ganti password sendiri | — | ✅ | ✅ | ✅ |
| Akses Live Session Control Board | — | — | ✅ | ✅ |
| Buka / tutup shift kasir | — | — | ✅ | ✅ |
| Check-in, walk-in, extend, pindah unit, open-tab F&B, counter sale, checkout | — | — | 🔸 (wajib shift `OPEN`) | 🔸 (wajib shift `OPEN`) |
| Tandai `NO_SHOW` (setelah grace period) | — | — | ✅ | ✅ |
| Void item F&B yang sudah `DELIVERED` (sebelum checkout) | — | — | ✅ (wajib alasan) | ✅ |
| Input skor / Walkover turnamen | — | — | ✅ | ✅ |
| Koreksi skor match yang sudah disahkan | — | — | — | 🔸 (selama match berikutnya belum selesai) |
| Cetak struk thermal | — | — | ✅ | ✅ |
| CRUD unit, toggle maintenance | — | — | — | ✅ |
| CRUD game & mapping game ↔ unit | — | — | — | ✅ |
| Atur tarif, paket durasi, paket deposit jam, parameter bisnis | — | — | — | ✅ |
| CRUD menu F&B & add-on, set stok | — | — | 🔸 (lihat stok saja) | ✅ |
| CRUD turnamen, pilih unit blok, tutup pendaftaran & generate bracket | — | — | — | ✅ |
| Lihat analytics, audit shift, laporan transaksi, ekspor CSV | — | — | — | ✅ |
| Tandai refund manual selesai (`REFUND_DUE` → `REFUNDED`) | — | — | — | ✅ |
| Kelola akun Operator | — | — | — | ✅ |

### 3.4 Route Access Matrix

| Rute | Guest | CUSTOMER | OPERATOR | ADMIN | Perilaku jika ditolak |
|---|:-:|:-:|:-:|:-:|---|
| `/`, `/floor-plan`, `/tournaments`, `/tournaments/:id` | ✅ | ✅ | ✅ | ✅ | — |
| `/login`, `/register` | ✅ | ↪ | ↪ | ↪ | User login dialihkan ke home role-nya |
| `/dashboard`, `/booking/new`, `/bookings`, `/bookings/:id`, `/packages`, `/profile` | ↪ `/login?callbackUrl=…` | ✅ | — (`/profile` ✅) | — (`/profile` ✅) | Staf dialihkan ke `/operator` atau `/admin` |
| `/operator`, `/operator/*` | ↪ `/login` | 403 | ✅ | ✅ | Halaman 403 fungsional |
| `/admin`, `/admin/*` | ↪ `/login` | 403 | 403 | ✅ | Halaman 403 fungsional |

**Home per role setelah login:** `CUSTOMER` → `callbackUrl` atau `/dashboard`; `OPERATOR` → `/operator`; `ADMIN` → `/admin`.

---

## 4. Functional Requirements

### 4.0 Parameter Bisnis Global (Tabel `Setting`, dapat diubah Admin)

| Key | Default | Keterangan |
|---|---|---|
| `loungeName`, `loungeAddress`, `loungePhone` | "PadDock Lounge", alamat demo | Dipakai di landing & struk |
| `openTime` / `closeTime` | `10:00` / `24:00` | Jam operasional harian (WIB). Booking reguler wajib berada di dalam rentang ini. |
| `overnightEndTime` | `06:00` | Batas akhir sesi khusus paket begadang (`isOvernight = true`) yang melewati tengah malam. |
| `slotGranularityMinutes` | `30` | Semua `startAt`/`endAt` booking online & durasi extend berkelipatan 30 menit. |
| `minBookingMinutes` | `60` | Durasi minimum booking online. |
| `minWalkInMinutes` | `30` | Durasi minimum walk-in. |
| `maxBookingDaysAhead` | `7` | Booking online maksimal H+7. |
| `holdMinutes` | `15` | Masa hold `PENDING_PAYMENT` (booking, registrasi turnamen, pembelian paket). |
| `maxActiveHoldsPerUser` | `2` | Maksimal hold `PENDING_PAYMENT` aktif per pelanggan (anti-spam penguncian slot). |
| `dpPercent` | `50` | Persentase DP dari total booking. |
| `cancelCutoffHours` | `2` | Pembatalan mandiri hanya jika `now ≤ startAt − 2 jam`. |
| `graceMinutes` | `15` | Toleransi keterlambatan check-in sebelum tombol `NO_SHOW` aktif (rentang yang diizinkan 15–20). |
| `earlyCheckInMinutes` | `10` | Check-in boleh paling cepat 10 menit sebelum `startAt` jika unit kosong. |
| `bookedSoonMinutes` | `60` | Ambang status `BOOKED_SOON` di floor plan. |
| `warningMinutes` | `10` | Ambang peringatan sisa waktu di control board. |
| `overtimeGraceMinutes` / `overtimeBlockMinutes` | `5` / `15` | Overtime ≤ 5 menit gratis; lewat itu ditagih per blok 15 menit (dibulatkan ke atas). |
| `paymentSimulatorEnabled` | dari env `PAYMENT_SIMULATOR_ENABLED` | Menampilkan tombol "Simulasikan Pembayaran Sukses" (hanya mode sandbox/demo). |

> [!NOTE]
> Nilai `Setting` di-snapshot ke record transaksi bila memengaruhi uang (misalnya `dpPercent` → `Booking.dpAmount`), sehingga perubahan setting tidak mengubah transaksi historis.

### 4.1 Zona Publik

#### 4.1.1 Functional Landing Page (`/`)

| ID | Requirement |
|---|---|
| FR-PUB-01 | Menampilkan hero ringkas berisi nama lounge, value proposition satu kalimat, dan CTA utama "Lihat Unit Kosong" (→ `/floor-plan`) serta CTA sekunder "Masuk / Daftar" (→ `/login`; untuk user login berubah menjadi "Booking Sekarang" / "Ke Dashboard"). |
| FR-PUB-02 | Counter live **"X Unit Tersedia Sekarang"** = jumlah unit berstatus live `AVAILABLE` (§4.1.2), diperbarui via polling yang sama dengan floor plan. Disertai rincian per zona (mis. "PS4 3 · PS5 2 · VIP 1"). |
| FR-PUB-03 | Ringkasan tarif per zona (`Regular PS4`, `Regular PS5`, `VIP Room`) menampilkan tarif per jam `WEEKDAY` dan `WEEKEND`, serta paket durasi aktif (mis. Paket 3 Jam, Paket Begadang) dari tabel `RateRule` & `DurationPackage`. |
| FR-PUB-04 | Highlight game populer (`Game.isPopular = true`) beserta jumlah unit yang menginstalnya; klik membuka `/floor-plan?game=<slug>`. |
| FR-PUB-05 | Banner turnamen mendatang: turnamen `OPEN_REGISTRATION` terdekat (judul, game, tanggal, sisa kuota "6/8 Slot", biaya) → `/tournaments/:id`. Disembunyikan jika tidak ada. |

#### 4.1.2 Interactive Floor Plan (`/floor-plan`)

**Status live unit (dihitung server, bukan kolom DB)** — dievaluasi berurutan, aturan pertama yang cocok menang:

| Prioritas | Status | Kondisi |
|---|---|---|
| 1 | `MAINTENANCE` | `ConsoleUnit.status = MAINTENANCE` |
| 2 | `IN_SESSION` | Ada booking `ACTIVE` di unit ini **atau** `now` berada di dalam `TournamentUnitBlock` turnamen aktif (`OPEN_REGISTRATION`/`ONGOING`). Sertakan `estimatedEndAt` (= `Booking.endAt`, atau `block.endAt`) dan `occupancyReason` (`SESSION` / `TOURNAMENT`). Sesi overtime tetap `IN_SESSION` dengan flag `isOvertime`. |
| 3 | `BOOKED_SOON` | Booking `CONFIRMED` atau `PENDING_PAYMENT` yang belum expired, **atau** blok turnamen aktif, dengan `startAt` dalam `≤ bookedSoonMinutes` (60) dari sekarang. Termasuk booking `CONFIRMED` yang `startAt`-nya sudah lewat tapi belum check-in (masih dalam grace / menunggu no-show). Sertakan `nextStartAt`. |
| 4 | `AVAILABLE` | Selain di atas. Sertakan `nextStartAt` jika ada (mis. "Kosong hingga 19:00"). |

| ID | Requirement |
|---|---|
| FR-PUB-10 | Denah menampilkan blok unit **dikelompokkan per zona** (Regular PS4, Regular PS5, VIP Room) dengan posisi berdasarkan `gridRow`/`gridCol` unit. Setiap blok menampilkan kode unit, tipe konsol, label status teks + ikon (tidak boleh hanya mengandalkan warna), dan info waktu kontekstual ("Selesai ±20:30", "Booking 19:00"). |
| FR-PUB-11 | Filter: (a) tipe konsol `PS4`/`PS5`, (b) kategori ruangan `REGULAR`/`VIP`, (c) **game terinstal** (searchable select, single-select; menampilkan hanya unit yang memiliki game tersebut), (d) toggle "Hanya yang tersedia". Filter tersimpan di query string (`?console=PS5&room=VIP&game=tekken-8&available=1`) agar dapat dibagikan. |
| FR-PUB-12 | Unit yang tidak lolos filter disembunyikan atau ditandai "tidak cocok" (keputusan presentasi di `DESIGN_SYSTEM.md`); ringkasan "N unit cocok dari M" selalu tampil. Empty state jika 0 unit cocok, dengan tombol reset filter. |
| FR-PUB-13 | **Unit Detail Drawer** (dibuka dengan klik unit; deep link `?unit=<code>`): nama/kode unit, zona, tipe konsol, spesifikasi layar (`displaySpec`), kapasitas pemain, jumlah stik bawaan (`includedControllers`), maks stik ekstra, tarif berlaku hari ini, daftar game terinstal (dengan pencarian jika > 10), dan **timeline bar hari ini `10:00–24:00`** yang menampilkan segmen terisi: booking reguler (tanpa identitas pelanggan) dan blok turnamen (dengan judul turnamen). Jika ada sesi begadang, timeline diperpanjang hingga `overnightEndTime`. |
| FR-PUB-14 | Tombol **"Booking Unit Ini"** di drawer → `/booking/new?unit=<code>`. Disabled dengan alasan jika unit `MAINTENANCE`. |
| FR-PUB-15 | Data diperbarui via polling `GET /api/floor-plan` setiap 10 detik (§5.14). Waktu relatif dihitung memakai `serverNow` dari payload untuk menghindari jam perangkat yang salah. |

**Edge cases**

| ID | Kasus | Perilaku |
|---|---|---|
| EC-PUB-01 | Unit `MAINTENANCE` punya booking di masa depan | Tetap tampil `MAINTENANCE`; booking baru ditolak; booking lama ditangani operator (pindah unit / batal). |
| EC-PUB-02 | Sesi `ACTIVE` sudah lewat `endAt` (overtime) | Tetap `IN_SESSION` + flag overtime; unit tidak pernah tampil `AVAILABLE` sebelum checkout. |
| EC-PUB-03 | Hold `PENDING_PAYMENT` kedaluwarsa | Diabaikan dalam perhitungan status walaupun belum dibersihkan job. |
| EC-PUB-04 | Privasi | Payload publik TIDAK BOLEH memuat nama, email, telepon, atau kode booking pelanggan. |

#### 4.1.3 Portal Turnamen Publik (`/tournaments`, `/tournaments/:id`)

| ID | Requirement |
|---|---|
| FR-PUB-20 | `/tournaments` menampilkan daftar turnamen dengan tab/filter status `OPEN_REGISTRATION`, `ONGOING`, `COMPLETED` (turnamen `DRAFT` dan `CANCELLED` tidak tampil publik). Setiap item: judul, game, tanggal & jam, kapasitas, sisa kuota (`6/8 Slot` — menghitung `CONFIRMED` + `PENDING_PAYMENT` yang belum expired), biaya pendaftaran (atau "Gratis"), dan status. |
| FR-PUB-21 | `/tournaments/:id` menampilkan: deskripsi, aturan, game, jadwal, info hadiah, unit yang dipakai, kuota, daftar peserta terkonfirmasi (nama tampilan saja), dan juara (jika `COMPLETED`). |
| FR-PUB-22 | **Visual Single-Elimination Bracket Tree** (tampil saat `ONGOING`/`COMPLETED`): kolom per babak (Babak 1 … Semifinal, Final), setiap node match menampilkan dua slot peserta (`TOP`/`BOTTOM`), skor, penanda pemenang, label `BYE` / `WO`, serta status match (`PENDING`, `READY`, `COMPLETED`, `BYE`). Garis penghubung mengikuti relasi `nextMatchId`. Diperbarui via polling 15 detik selama `ONGOING`. |
| FR-PUB-23 | Saat `OPEN_REGISTRATION`, bracket belum ada → tampilkan placeholder "Bracket dibuat setelah pendaftaran ditutup". |
| FR-PUB-24 | Aksi pendaftaran (lihat §4.3.6): Guest melihat tombol "Masuk untuk Daftar" → `/login?callbackUrl=/tournaments/:id`. |

### 4.2 Autentikasi & Demo Readiness (`/login`, `/register`)

| ID | Requirement |
|---|---|
| FR-AUTH-01 | Login dengan email + password (Auth.js Credentials provider, strategi sesi JWT). Pesan error generik "Email atau password salah" (tidak membocorkan apakah email terdaftar). |
| FR-AUTH-02 | Register: nama, email (unik, lowercase), nomor WA (format Indonesia `^(\+62\|62\|0)8[1-9][0-9]{6,11}$`, dinormalisasi ke `62…`), password (min 8 karakter) + konfirmasi. Role selalu `CUSTOMER`. Setelah sukses langsung login dan diarahkan ke `callbackUrl` atau `/dashboard`. |
| FR-AUTH-03 | **Delayed Login:** `callbackUrl` (hanya path internal yang diawali `/`, divalidasi untuk mencegah open redirect) dipertahankan melewati login & register, sehingga pilihan slot di query string `/booking/new?...` tidak hilang. |
| FR-AUTH-04 | **3 Tombol Quick Demo Login** — "Masuk sebagai Customer", "Masuk sebagai Operator", "Masuk sebagai Admin" — hanya dirender dan hanya berfungsi di server jika env `DEMO_MODE=true`. Masing-masing login ke akun seeder (§9.7). |
| FR-AUTH-05 | Rate limit login: maks 10 percobaan gagal / 15 menit per kombinasi IP+email (in-memory; lihat catatan shortcut di §9.1). |
| FR-AUTH-06 | Logout tersedia di semua layout terautentikasi. |

### 4.3 Zona Pelanggan (`CUSTOMER`)

#### 4.3.1 Customer Dashboard (`/dashboard`)

| ID | Requirement |
|---|---|
| FR-CUS-01 | Kartu **booking aktif terdekat** (status `CONFIRMED`/`PENDING_PAYMENT` dengan `startAt` terdekat, atau `ACTIVE`): unit, jam, kode `PADD-XXXX`, status, dan **countdown menuju jam main**. Untuk `ACTIVE`: countdown **sisa waktu bermain**. Untuk `PENDING_PAYMENT`: countdown sisa waktu hold + tombol "Lanjutkan Pembayaran". |
| FR-CUS-02 | Tombol cepat **"Pesan F&B ke Sesi Aktif"** muncul otomatis **hanya jika** pelanggan memiliki booking `ACTIVE` (§4.3.7). Menampilkan badge jumlah pesanan `PENDING_DELIVERY` miliknya. |
| FR-CUS-03 | Kartu **Saldo Paket Jam** menampilkan saldo dalam format "X jam Y menit" (sumber: ledger), tautan ke `/packages`. |
| FR-CUS-04 | Kartu **jadwal turnamen aktif**: untuk setiap registrasi `CONFIRMED` pada turnamen `OPEN_REGISTRATION`/`ONGOING` — nama turnamen, tanggal, dan jika bracket sudah ada: match berikutnya (babak, lawan atau "Menunggu pemenang Match X", jadwal/unit jika sudah ditetapkan, status). Jika tersingkir: "Tersingkir di Babak N". |
| FR-CUS-05 | Pintasan booking cepat: daftar 3 unit terakhir yang dipakai + tombol "Booking Baru". |

#### 4.3.2 Smart Booking & Checkout (`/booking/new`)

**Alur:** Pilih unit (atau prefilled dari query) → pilih tanggal → pilih jam mulai → pilih mode tarif (Per Jam / Paket) & durasi → pilih add-on stik ekstra → lihat rincian harga → pilih metode bayar → konfirmasi.

| ID | Requirement |
|---|---|
| FR-BKG-01 | **Delayed Login prefill:** query `unit`, `date` (`YYYY-MM-DD`), `start` (`HH:mm`), `duration` (menit), `package` (id) mengisi form otomatis. Semua nilai prefilled **divalidasi ulang** di server; jika slot sudah tidak tersedia, tampilkan pesan dan biarkan user memilih ulang (bukan error fatal). |
| FR-BKG-02 | **Smart Time-Slot Picker:** untuk unit + tanggal terpilih, server mengembalikan daftar slot 30 menit dalam jam operasional beserta status (tersedia / terisi booking / terisi turnamen / sudah lewat). Slot sebelum `now` (dibulatkan ke atas ke slot berikutnya) tidak bisa dipilih. |
| FR-BKG-03 | Setelah jam mulai dipilih, pilihan durasi yang **menabrak booking berikutnya, blok turnamen, atau jam tutup** otomatis disabled dengan keterangan (mis. "Maks 2 jam — unit dibooking pukul 21:00"). Paket yang durasinya tidak muat juga disabled. |
| FR-BKG-04 | **Dynamic Pricing Calculator** (sumber tunggal di server, §5.8; client hanya menampilkan hasil preview dari server action `quoteBooking`): tipe unit/zona × jenis hari (`WEEKDAY`/`WEEKEND`, berdasarkan `startAt` WIB) × mode tarif (per jam atau paket durasi hemat, termasuk paket begadang) + add-on stik ekstra. Menampilkan rincian baris, total, jumlah DP, dan penghematan paket vs per jam. |
| FR-BKG-05 | Add-on stik ekstra: jumlah `0..unit.maxExtraControllers`, harga flat per sesi dari `MenuItem` kategori `ADDON` dengan `isControllerAddon = true`. |
| FR-BKG-06 | **Metode bayar 1 — Potong Saldo Paket Jam:** tersedia jika mode tarif = Per Jam. Menit yang dipotong = `ceil(durationMinutes × zone.balanceMultiplier)`. Jika saldo cukup: dalam satu transaksi atomik → booking `CONFIRMED`, ledger `USAGE` (negatif). Biaya add-on stik ekstra dicatat sebagai tagihan sesi dan dibayar saat checkout. Jika saldo kurang → tombol disabled dengan info kekurangan menit + tautan beli paket. |
| FR-BKG-07 | **Metode bayar 2 — Midtrans Snap (DP atau Lunas):** booking dibuat `PENDING_PAYMENT` dengan `expiresAt = createdAt + 15 menit` (slot langsung terkunci), record `Payment` dibuat, Snap token diminta dengan `expiry` 15 menit, lalu popup Snap dibuka. Status hanya berubah menjadi `CONFIRMED` oleh webhook terverifikasi / status sync server / simulator — **bukan** oleh callback `onSuccess` di browser. |
| FR-BKG-08 | Halaman menampilkan countdown hold, tombol "Bayar Sekarang" (membuka ulang Snap dengan token yang sama selama belum expired), tombol "Cek Status Pembayaran" (server memanggil Midtrans Status API), tombol "Batalkan" (melepas slot), dan **keterangan mode sandbox** ("Pembayaran berjalan di Midtrans Sandbox — tidak ada uang sungguhan"). |
| FR-BKG-09 | **Tombol Simulasi Bayar Sukses** tampil hanya jika `paymentSimulatorEnabled`. Menjalankan handler hasil pembayaran yang sama dengan webhook (§5.9.5) dan menandai `Payment.isSimulated = true`. Dipakai untuk demo lokal tanpa tunnel. |
| FR-BKG-10 | Setelah `CONFIRMED`, user diarahkan ke Digital Pass `/bookings/:id`. |

**Business rules**

| ID | Aturan |
|---|---|
| BR-BKG-01 | `startAt` dan durasi berkelipatan `slotGranularityMinutes` (30). Durasi online ≥ `minBookingMinutes` (60). Tanggal ≤ H+`maxBookingDaysAhead`. |
| BR-BKG-02 | Booking reguler: `startAt ≥ openTime` dan `endAt ≤ closeTime` pada hari operasional yang sama. Paket `isOvernight`: wajib mulai tepat di `fixedStartTime` (mis. 22:00) dan boleh berakhir hingga `overnightEndTime` keesokan harinya. |
| BR-BKG-03 | Jenis hari ditentukan dari `startAt` (WIB): Sabtu & Minggu = `WEEKEND`, selain itu `WEEKDAY`. Sesi yang melewati tengah malam memakai jenis hari saat mulai. |
| BR-BKG-04 | Paket durasi hanya berlaku jika `zoneId` paket = zona unit dan `dayRule` (`ANY`/`WEEKDAY`/`WEEKEND`) cocok. Paket tidak bisa digabung dengan pembayaran saldo jam. |
| BR-BKG-05 | `dpAmount = ceil(totalAmount × dpPercent / 100)`. Pilihan "Lunas" → `chargeAmount = totalAmount`. |
| BR-BKG-06 | Seorang pelanggan maksimal memiliki `maxActiveHoldsPerUser` (2) booking/registrasi `PENDING_PAYMENT` yang belum expired. |
| BR-BKG-07 | Pembuatan booking WAJIB melewati overlap engine (§5.5) di dalam transaksi dengan row lock unit. Unit `MAINTENANCE` atau `isActive = false` ditolak. |
| BR-BKG-08 | Harga & tarif di-snapshot saat booking dibuat (`hourlyRateSnapshot`, `dayTypeSnapshot`, `baseAmount`, `dpAmount`, baris `BookingCharge`). |

**Edge cases**

| ID | Kasus | Perilaku |
|---|---|---|
| EC-BKG-01 | Dua pelanggan memilih slot yang sama bersamaan | Hanya satu transaksi yang lolos (row lock); yang lain menerima `SLOT_CONFLICT` + saran slot terdekat. |
| EC-BKG-02 | Webhook `settlement` datang setelah hold expired | Handler mencoba mengunci ulang slot: jika masih kosong → `CONFIRMED`; jika sudah diambil → booking tetap `EXPIRED`, `Payment.status = REFUND_DUE`, muncul alert di `/admin/reports`. |
| EC-BKG-03 | User menutup popup Snap | Booking tetap `PENDING_PAYMENT` hingga expired; bisa dilanjutkan dari dashboard. |
| EC-BKG-04 | Webhook `expire`/`cancel`/`deny`/`failure` | Booking → `EXPIRED` (atau `CANCELLED` untuk `cancel`), slot dilepas, `Payment` diperbarui. |
| EC-BKG-05 | Tarif diubah admin saat user di halaman checkout | Harga final dihitung ulang di server saat `createBooking`; jika berbeda dari quote yang ditampilkan, kembalikan `PRICE_CHANGED` dengan quote baru untuk dikonfirmasi ulang. |
| EC-BKG-06 | Turnamen baru dipublikasikan di slot yang sedang di-hold | Tidak mungkin: publikasi turnamen juga melewati overlap engine dan akan ditolak (lihat BR-TRN-03). |
| EC-BKG-07 | Saldo jam berkurang di tab lain sebelum konfirmasi | Saldo dicek ulang di dalam transaksi dengan lock baris `User`; gagal → `INSUFFICIENT_BALANCE`. |

#### 4.3.3 Riwayat & Digital Pass (`/bookings`, `/bookings/:id`)

| ID | Requirement |
|---|---|
| FR-CUS-10 | `/bookings`: daftar booking milik user, tab "Mendatang" (`PENDING_PAYMENT`, `CONFIRMED`, `ACTIVE`) dan "Riwayat" (`COMPLETED`, `CANCELLED`, `EXPIRED`, `NO_SHOW`), paginasi 20/halaman. |
| FR-CUS-11 | `/bookings/:id` (**Digital Pass**): kode unik `PADD-XXXX` dalam teks besar + **QR Code** (`qrcode.react`) berisi string kode booking saja, unit, zona, tanggal, jam, durasi, status, metode bayar, jumlah terbayar, dan sisa tagihan estimasi. QR hanya ditampilkan untuk `CONFIRMED`/`ACTIVE`. |
| FR-CUS-12 | Akses hanya untuk pemilik booking; selain itu 404 (bukan 403, agar tidak membocorkan keberadaan record). |
| FR-CUS-13 | Setelah `COMPLETED`: **struk digital** dengan pemisahan baris — sewa unit, extend, overtime, penyesuaian pindah unit, add-on stik, item F&B (nama, qty, harga snapshot), denda, potongan DP/terbayar, total, metode bayar akhir. |

**Format kode booking:** `PADD-` + 4 karakter dari alfabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (tanpa `0/O/1/I`), dibangkitkan dengan `crypto.randomInt`, unik (constraint DB, retry hingga 5x saat tabrakan). Kapasitas ±1 juta kode — cukup untuk skala satu lounge.

#### 4.3.4 Pembatalan Mandiri

| ID | Aturan |
|---|---|
| BR-CXL-01 | `PENDING_PAYMENT` dapat dibatalkan kapan saja oleh pemiliknya → `CANCELLED`, slot dilepas, `Payment` → `CANCELLED`. |
| BR-CXL-02 | `CONFIRMED` dapat dibatalkan pemiliknya hanya jika `now ≤ startAt − cancelCutoffHours` (default 2 jam). Di luar itu tombol disabled dengan keterangan batas waktu; server tetap memvalidasi (`CANCEL_WINDOW_PASSED`). |
| BR-CXL-03 | Refund: jika dibayar saldo jam → ledger `REFUND` sebesar menit yang dipotong (otomatis, atomik). Jika dibayar Midtrans → `Payment.status = REFUND_DUE` (refund diproses manual oleh Admin di luar sistem lalu ditandai `REFUNDED`; integrasi Refund API Midtrans di luar cakupan). |
| BR-CXL-04 | `ACTIVE` dan state terminal tidak dapat dibatalkan pelanggan. |

#### 4.3.5 Paket Deposit Jam (`/packages`)

| ID | Requirement |
|---|---|
| FR-PKG-01 | Katalog `PrepaidPackage` aktif (mis. 5 jam, 10 jam, 20 jam) dengan harga, menit, dan harga efektif per jam. |
| FR-PKG-02 | Beli via Midtrans Snap: `PackagePurchase` (`PENDING_PAYMENT`, `expiresAt` +15 menit) + `Payment`. Saat settlement: `PackagePurchase` → `PAID` dan ledger `PURCHASE` (+menit) dalam transaksi yang sama. Tombol simulasi berlaku sama seperti booking. |
| FR-PKG-03 | **Riwayat mutasi Append-Only Time Ledger**: tanggal, tipe (`PURCHASE`, `USAGE`, `REFUND`), menit (+/−), saldo setelah mutasi, referensi (kode booking / nama paket / nama turnamen), paginasi. |
| BR-PKG-01 | Saldo menit tidak kedaluwarsa (lihat Lampiran A). Saldo berlaku di semua zona dengan pengali `zone.balanceMultiplier` (default Regular 1.0, VIP 2.0). |

#### 4.3.6 Pendaftaran Turnamen (di `/tournaments/:id`)

| ID | Requirement |
|---|---|
| FR-TRG-01 | Tombol **"Daftar Turnamen"** tampil jika status `OPEN_REGISTRATION`, `now < tournament.startAt`, kuota belum penuh, dan user belum terdaftar aktif. Jika penuh: "Kuota Penuh". |
| FR-TRG-02 | Turnamen gratis (`entryFee = 0`) → registrasi langsung `CONFIRMED`. |
| FR-TRG-03 | Turnamen berbayar → pilih (a) **Midtrans Snap**: registrasi `PENDING_PAYMENT` + hold 15 menit (menghitung kuota), atau (b) **Potong Saldo Paket Jam** jika `entryFeeMinutes` diisi admin: ledger `USAGE` + registrasi `CONFIRMED` atomik. |
| FR-TRG-04 | Validasi kapasitas atomik: transaksi mengunci baris `Tournament` (`FOR UPDATE`), menghitung `CONFIRMED` + `PENDING_PAYMENT` belum expired, dan menolak jika `≥ capacity` (`QUOTA_FULL`). Satu user hanya boleh punya satu registrasi aktif per turnamen (partial unique index). |
| FR-TRG-05 | Tombol **"Batalkan Pendaftaran"** hanya tersedia selama status `OPEN_REGISTRATION` (sebelum Admin menutup pendaftaran & generate bracket). Refund mengikuti BR-CXL-03 (saldo → `REFUND`; Midtrans → `REFUND_DUE`). |
| FR-TRG-06 | Setelah terdaftar, halaman menampilkan status registrasi pelanggan dan (saat `ONGOING`) menyorot posisinya di bracket. |

**Edge cases**

| ID | Kasus | Perilaku |
|---|---|---|
| EC-TRG-01 | Dua user merebut slot terakhir bersamaan | Lock baris `Tournament` → hanya satu berhasil. |
| EC-TRG-02 | Settlement datang setelah registrasi expired atau setelah bracket di-generate | Jika masih `OPEN_REGISTRATION` dan kuota tersedia → `CONFIRMED`; selain itu registrasi tetap `EXPIRED` dan `Payment` → `REFUND_DUE`. |
| EC-TRG-03 | Admin generate bracket saat ada hold `PENDING_PAYMENT` aktif | Hold tersebut di-`EXPIRED` dalam transaksi generate (lihat BR-TRN-06). |

#### 4.3.7 Pesan F&B Mandiri ke Sesi Aktif

| ID | Requirement |
|---|---|
| FR-FNB-C01 | Tersedia (dari dashboard / Digital Pass) hanya jika user memiliki booking `ACTIVE`. Menampilkan menu aktif kategori `FOOD`/`DRINK` (item `ADDON` stik tidak dijual lewat jalur ini) dengan harga dan indikator "Habis" jika `stock = 0`. |
| FR-FNB-C02 | Submit membuat `FnbOrder` (`type = SESSION_TAB`, `source = CUSTOMER`, `status = PENDING_DELIVERY`) dengan snapshot nama & harga. **Stok belum dikurangi** pada tahap ini (hanya dicek ketersediaannya secara lunak). Maks 10 item berbeda, qty 1–20 per item. |
| FR-FNB-C03 | Pelanggan dapat membatalkan pesanannya sendiri selama masih `PENDING_DELIVERY`. |
| FR-FNB-C04 | Status pesanan (`PENDING_DELIVERY` / `DELIVERED` / `CANCELLED`) dan subtotal tab berjalan terlihat di Digital Pass. |

#### 4.3.8 Profil & Keamanan (`/profile`)

| ID | Requirement |
|---|---|
| FR-PRF-01 | Edit nama dan nomor WA (validasi sama dengan register). Email read-only. |
| FR-PRF-02 | Ganti password: wajib password lama, password baru min 8 karakter + konfirmasi. |
| FR-PRF-03 | Halaman yang sama dipakai Operator & Admin (dengan layout masing-masing). |

### 4.4 Zona Operasional Kasir (`OPERATOR`)

> [!IMPORTANT]
> Semua aksi transaksional operator (check-in, walk-in, extend, pindah unit, tambah/void/antar F&B, counter sale, checkout, no-show) WAJIB ditolak dengan `SHIFT_NOT_OPEN` jika tidak ada `CashierShift` berstatus `OPEN`. Aksi read-only dan input skor turnamen tidak memerlukan shift.

#### 4.4.1 Live Session Control Board (`/operator`)

| ID | Requirement |
|---|---|
| FR-OPS-01 | Header: status shift (operator, jam buka, ringkasan transaksi shift) atau CTA "Buka Shift" jika belum ada; kolom cari/scan kode `PADD-XXXX`; tombol "Walk-In", "Counter Sale F&B". |
| FR-OPS-02 | Grid kartu **seluruh unit** dikelompokkan per zona. Setiap kartu: kode unit, status live (§4.1.2), nama pelanggan/walk-in, **live countdown timer** sisa waktu (`endAt − now`, dihitung dengan offset `serverNow`), jam mulai–selesai, total tagihan berjalan, jumlah stik (bawaan + ekstra), dan booking berikutnya hari ini. |
| FR-OPS-03 | Peringatan status: `WARNING` saat sisa < `warningMinutes` (10), `OVERTIME` saat `now > endAt` (menampilkan durasi overtime berjalan dan estimasi biaya overtime). Penanda wajib berupa teks + ikon, bukan warna saja. |
| FR-OPS-04 | Indikator **pesanan F&B mandiri `PENDING_DELIVERY`** per kartu (jumlah item) + panel ringkas "Pesanan Menunggu Diantar" berurutan dari yang terlama. |
| FR-OPS-05 | Daftar ringkas "Booking Akan Datang (2 jam ke depan)" dan "Melewati Grace Period" sebagai pintasan ke `/operator/bookings`. |
| FR-OPS-06 | Polling `GET /api/operator/board` setiap 5 detik; setiap aksi sukses langsung memperbarui board (revalidate) tanpa menunggu polling. |
| FR-OPS-07 | Semua aksi berikut dijalankan via **Drawer/Modal tanpa pindah halaman**. |

#### 4.4.2 Check-In Booking Online

| ID | Requirement |
|---|---|
| FR-OPS-10 | Input kode (ketik manual atau scanner QR/barcode USB yang bekerja sebagai keyboard input). Menampilkan ringkasan booking (nama pelanggan, nomor WA tersamarkan sebagian, unit, jam, status bayar, sisa tagihan) untuk verifikasi visual sebelum konfirmasi. |
| FR-OPS-11 | Konfirmasi → `CONFIRMED` → `ACTIVE`, `checkedInAt = now`, `checkedInById`, timer berjalan menuju `endAt` (tetap). |
| BR-CHK-01 | Check-in diizinkan dari `startAt − earlyCheckInMinutes` (10) hingga kapan pun sebelum ditandai `NO_SHOW`, dengan syarat unit tidak sedang dipakai sesi `ACTIVE` lain. Check-in lebih awal tidak memajukan `endAt` (bonus menit); check-in terlambat tidak memundurkan `endAt`. |
| BR-CHK-02 | Booking `PENDING_PAYMENT`, terminal, atau bukan untuk hari ini ditolak dengan pesan jelas (`INVALID_TRANSITION` / `NOT_CHECKIN_WINDOW`). |
| EC-CHK-01 | Unit masih dipakai sesi sebelumnya yang overtime | Check-in diblokir; board menyarankan checkout sesi sebelumnya atau **pindah unit** booking ke unit kosong setara (aksi transfer pada booking `CONFIRMED`, mengikuti overlap engine). |

#### 4.4.3 Quick Walk-In

| ID | Requirement |
|---|---|
| FR-OPS-20 | Form: unit (hanya yang live `AVAILABLE`), nama pelanggan (wajib), nomor WA (opsional), atau tautkan ke akun `CUSTOMER` terdaftar (cari email/WA), mode tarif (per jam / paket yang muat), durasi, stik ekstra. |
| FR-OPS-21 | Sistem menghitung **durasi maksimal aman**: `maxSafe = floorToSlot(min(nextBlockStart, closeTime) − now)`, dengan `nextBlockStart` = awal booking aktif (`PENDING_PAYMENT` valid / `CONFIRMED`) atau blok turnamen berikutnya di unit tersebut. Pilihan durasi di atas `maxSafe` disabled dengan keterangan ("Maks 1 jam 30 menit — booking online 19:00"). |
| FR-OPS-22 | Submit → overlap engine (§5.5) → booking `source = WALK_IN` langsung berstatus `ACTIVE` dengan `startAt = checkedInAt = now`, `paymentPlan = POSTPAID`, baris `BookingCharge` `RENTAL` dibuat. |
| BR-WLK-01 | Jika `maxSafe < minWalkInMinutes` (30) → unit tidak bisa dipakai walk-in (`SLOT_CONFLICT`), tampilkan unit alternatif. |
| BR-WLK-02 | Pembayaran walk-in dilakukan di checkout (Tunai / QRIS simulasi). |

#### 4.4.4 Smart Extend & Unit Transfer

| ID | Requirement |
|---|---|
| FR-OPS-30 | Extend: pilih tambahan durasi (kelipatan 30 menit). Server mengecek interval `[currentEnd, currentEnd + extension)` di unit saat ini via overlap engine (mengecualikan booking itu sendiri) dan batas jam tutup. |
| FR-OPS-31 | Jika tersedia → `endAt` bertambah, baris `BookingCharge` `EXTEND` dibuat (tarif zona unit saat ini, jenis hari = saat extend dimulai, snapshot). |
| FR-OPS-32 | Jika bentrok → extend di unit saat ini ditolak dengan alasan ("Unit dibooking 20:00 oleh booking online" / "Unit dipakai turnamen X mulai 20:00"), dan respons langsung memuat **daftar unit alternatif** yang kosong untuk interval `[now, currentEnd + extension)` — diurutkan: zona sama dulu, lalu zona lain — beserta selisih harga. |
| FR-OPS-33 | **Pindah Unit 1 klik**: dalam satu transaksi, kunci kedua unit (urutan id ascending), validasi unit tujuan, catat `UnitTransfer` (unit asal, tujuan, waktu, alasan), ubah `Booking.unitId` ke unit tujuan, set `Booking.startAt = now` (interval reservasi di unit tujuan; waktu mulai sesi asli tetap di `checkedInAt`), terapkan extend jika diminta. Unit asal langsung kosong. |
| BR-TRF-01 | Penyesuaian harga pindah unit: `max(0, (newRate − oldRate) × remainingMinutes / 60)` dicatat sebagai `TRANSFER_ADJUSTMENT`. Pindah ke unit lebih murah tidak menghasilkan pengembalian dana. |
| BR-TRF-02 | Stik ekstra yang disewa ikut pindah; checklist checkout memakai `includedControllers` unit **tujuan** + `extraControllers`. |
| BR-TRF-03 | Pindah unit juga tersedia tanpa extend (mis. unit rusak mendadak) dan untuk booking `CONFIRMED` yang belum check-in. Untuk booking `CONFIRMED`, interval `[startAt, endAt)` tidak berubah dan dicek utuh di unit tujuan; aturan `startAt = now` hanya berlaku untuk sesi `ACTIVE`. |
| BR-TRF-04 | Sesi `ACTIVE` yang sedang overtime (`endAt ≤ now`) hanya bisa dipindah bersama extend, sehingga `endAt` baru > `now`. |

#### 4.4.5 In-Session F&B Open Tab & Extra Controller

| ID | Requirement |
|---|---|
| FR-OPS-40 | Open Tab **menempel ke sesi unit `ACTIVE`** (bukan POS terpisah). Operator memilih item + qty → `FnbOrder` (`SESSION_TAB`, `source = OPERATOR`) langsung `DELIVERED`, stok dikurangi atomik (§5.11), item masuk tagihan sesi. |
| FR-OPS-41 | Pesanan mandiri pelanggan: tombol **"Antar / Konfirmasi"** → `PENDING_DELIVERY` → `DELIVERED`, stok dikurangi atomik, `deliveredById`/`deliveredAt` tercatat. Jika stok tidak cukup → `INSUFFICIENT_STOCK`; operator dapat mengubah qty (mengurangi) atau membatalkan pesanan dengan alasan. |
| FR-OPS-42 | **Sewa stik ekstra di tengah sesi**: tambah N stik (≤ sisa kuota `maxExtraControllers − extraControllers`) → `Booking.extraControllers += N` dan `BookingCharge` `ADDON` (harga flat snapshot). |
| FR-OPS-43 | **Void item** `DELIVERED` sebelum checkout (salah input): wajib alasan, stok dikembalikan, tercatat di `AuditLog`. |
| BR-TAB-01 | Tidak boleh menambah item ke booking yang bukan `ACTIVE`. Checkout ditolak selama masih ada pesanan `PENDING_DELIVERY` pada sesi tersebut (harus diantar atau dibatalkan dulu). |

#### 4.4.6 Quick Counter Sale F&B (Non-Player / Penonton)

| ID | Requirement |
|---|---|
| FR-OPS-50 | Satu modal ringkas: pilih item `FOOD`/`DRINK` + qty → total → metode bayar **Tunai** (input uang diterima, sistem menghitung kembalian; uang diterima harus ≥ total) atau **QRIS (simulasi)** → simpan. |
| FR-OPS-51 | Dalam satu transaksi: `FnbOrder` (`COUNTER_SALE`, `DELIVERED`, `shiftId`), pengurangan stok atomik, dan `Payment` (`CASH`/`QRIS_SIM`, `SETTLED`, `shiftId`). Masuk rekap omzet F&B shift berjalan. |
| FR-OPS-52 | Opsi cetak struk langsung (`/operator/receipt/:id?kind=counter`). |

#### 4.4.7 Final Checkout + Controller Handover Guard

| ID | Requirement |
|---|---|
| FR-OPS-60 | Drawer checkout menampilkan rincian tagihan: sewa (RENTAL), extend, overtime (otomatis dihitung saat checkout dibuka, §5.8), penyesuaian pindah unit, add-on stik, F&B tab (DELIVERED), denda, dikurangi **sudah terbayar** (DP/lunas Midtrans; sewa yang ditanggung saldo jam tampil sebagai baris Rp 0 dengan keterangan menit). |
| FR-OPS-61 | **Controller Handover Guard:** checklist wajib "N stik kembali lengkap" dengan `N = includedControllers (unit saat ini) + extraControllers`. Tombol "Selesai & Checkout" disabled sampai checklist dicentang **atau** operator memilih "Ada stik kurang/rusak" lalu mengisi jumlah yang kembali, catatan (wajib), dan nominal denda (≥ 0) → baris `PENALTY`. |
| FR-OPS-62 | `amountDue = max(0, Σ BookingCharge.amount + Σ F&B DELIVERED − paidAmount)`. Jika `amountDue > 0`, pilih Tunai (uang diterima + kembalian) atau QRIS simulasi → `Payment` (`purpose = CHECKOUT`, `SETTLED`, `shiftId`). |
| FR-OPS-63 | Commit atomik: `Booking` → `COMPLETED`, `checkedOutAt`, `checkedOutById`, `totalAmount`, `controllersReturned`, `checkoutShiftId`; unit kembali kosong. Setelah sukses tampil tombol "Cetak Struk". |
| EC-OUT-01 | Checkout dua kali bersamaan (dua tab kasir) | Lock baris booking + validasi state machine → klik kedua menerima `INVALID_TRANSITION`. |
| EC-OUT-02 | `paidAmount > total` (mis. lunas lalu tidak ada tambahan) | `amountDue = 0`, tidak ada kembalian otomatis (kelebihan bayar tidak mungkin terjadi pada alur normal karena DP ≤ total). |

#### 4.4.8 Antrean Reservasi & No-Show (`/operator/bookings`)

| ID | Requirement |
|---|---|
| FR-OPS-70 | Daftar booking online **hari ini** terurut `startAt`: kode, pelanggan, unit, jam, status, status bayar; filter status; tombol aksi kontekstual (Check-In, Pindah Unit, No-Show). |
| FR-OPS-71 | Booking `CONFIRMED` dengan `now > startAt + graceMinutes` mendapat indikator **"Melewati Grace Period"** dan tombol 1-klik **`NO_SHOW`** (dengan konfirmasi). |
| BR-NSH-01 | `NO_SHOW` hanya dari `CONFIRMED` dan hanya setelah grace period. DP Midtrans **hangus** (payment tetap `SETTLED`, dicatat sebagai pendapatan "DP Hangus"); menit saldo jam yang dipotong **tidak dikembalikan**. Sisa interval booking langsung dilepas sehingga unit dapat dipakai walk-in. |

#### 4.4.9 Meja Skor Turnamen (`/operator/tournaments`)

| ID | Requirement |
|---|---|
| FR-OPS-80 | Pilih turnamen `ONGOING` → daftar match dikelompokkan per babak; match `READY` ditonjolkan sebagai "Siap Dimainkan". Opsional: set `unitId` & `scheduledAt` match (dari unit yang diblok turnamen). |
| FR-OPS-81 | Input skor akhir `scoreA` vs `scoreB` (bilangan bulat ≥ 0, **tidak boleh seri** — single elimination wajib ada pemenang; adu penalti dimasukkan ke skor akhir sesuai aturan turnamen) → konfirmasi → match `COMPLETED`, `winReason = NORMAL`. |
| FR-OPS-82 | Tombol **"Menangkan Lawan (Walkover / WO)"**: pilih peserta yang hadir → `winReason = WALKOVER`, skor kosong. |
| FR-OPS-83 | Pengesahan otomatis memajukan pemenang ke slot (`TOP`/`BOTTOM`) di `nextMatchId` secara atomik; match berikutnya menjadi `READY` jika kedua slot terisi. Jika match Final selesai → turnamen `COMPLETED`, `championRegistrationId` & `runnerUpRegistrationId` terisi, blok unit turnamen otomatis tidak aktif lagi. |
| BR-SCR-01 | Operator tidak pernah mengedit struktur bracket. Match yang sudah `COMPLETED` tidak dapat diubah operator (koreksi = Admin, §4.5.6). Hanya match `READY` yang dapat disahkan. |

#### 4.4.10 Manajemen Shift Kasir (`/operator/shift`)

| ID | Requirement |
|---|---|
| FR-SFT-01 | **Buka Shift**: input modal awal laci tunai (`openingCash ≥ 0`). Hanya **satu shift `OPEN` secara global** (satu laci kas per lounge; partial unique index). Jika ada shift terbuka milik operator lain, tampilkan pemiliknya dan instruksi untuk menutupnya terlebih dahulu. |
| FR-SFT-02 | Selama shift: ringkasan live — total tunai, total QRIS simulasi, total Midtrans online yang settle dalam rentang shift (informasi), jumlah transaksi per kategori (checkout sesi, counter sale). |
| FR-SFT-03 | **Tutup Shift**: input uang tunai fisik (`actualCash`). Sistem menghitung `expectedCash = openingCash + Σ Payment(method = CASH, status = SETTLED, shiftId)`, `variance = actualCash − expectedCash`, `nonCashTotal = Σ QRIS_SIM(shiftId) + Σ MIDTRANS settled di rentang [openedAt, closedAt]`. Jika `variance ≠ 0` → catatan penjelasan wajib. |
| FR-SFT-04 | Shift ditutup oleh pembukanya atau Admin. Sesi `ACTIVE` boleh tetap berjalan saat pergantian shift; pembayaran checkout masuk ke shift yang sedang `OPEN` saat dibayar. |
| FR-SFT-05 | Riwayat shift milik operator (10 terakhir) dengan variance. |

#### 4.4.11 Thermal Receipt Print View (`/operator/receipt/:id`)

| ID | Requirement |
|---|---|
| FR-RCP-01 | Halaman bersih tanpa navigasi, query `kind=session|counter`, `w=58|80` (default 80). `@media print` dengan `@page { size: <w>mm auto; margin: 0 }`, lebar konten mengikuti kertas, auto `window.print()` opsional via tombol. |
| FR-RCP-02 | Isi: nama/alamat/telepon lounge, nomor struk (kode booking atau id order), tanggal-jam, kasir, unit & durasi (sesi), rincian baris (sewa, extend, overtime, transfer, add-on stik, F&B, denda), subtotal, potongan DP/terbayar, total bayar, metode, uang diterima & kembalian (tunai), catatan "Terima kasih". |
| FR-RCP-03 | Hanya OPERATOR/ADMIN. Pelanggan melihat versi digitalnya di `/bookings/:id`. |

### 4.5 Zona Pemilik (`ADMIN`)

#### 4.5.1 Analytics Command Center (`/admin`)

| ID | KPI / Grafik | Definisi (periode default: bulan berjalan WIB, bisa diubah: 7 hari / 30 hari / bulan ini / bulan lalu) |
|---|---|---|
| FR-ADM-01 | **Total Omzet** | Basis kas: Σ `Payment` `SETTLED` (semua purpose & metode) dalam periode − Σ yang berstatus `REFUNDED`. Ditampilkan juga pecahan per kategori (Sewa, F&B, Paket Jam, Turnamen). |
| FR-ADM-02 | **Rasio Okupansi Unit** | `Σ menit terpakai / Σ menit tersedia`. Menit terpakai = durasi aktual sesi (`checkedInAt → checkedOutAt`, dipecah per unit memakai `UnitTransfer`) + durasi blok turnamen yang terlaksana. Menit tersedia = jumlah unit aktif non-maintenance × menit jam operasional per hari. Tampilkan juga per unit/zona (tabel). |
| FR-ADM-03 | **Rata-rata Durasi Sesi** | Rata-rata `checkedOutAt − checkedInAt` untuk booking `COMPLETED`. |
| FR-ADM-04 | **Tingkat No-Show** | `NO_SHOW / (NO_SHOW + COMPLETED + ACTIVE)` untuk booking `source = ONLINE` dengan `startAt` dalam periode. |
| FR-ADM-05 | **Alert Selisih Kas** | Daftar shift `CLOSED` dalam periode dengan `variance ≠ 0` (operator, tanggal, nilai, catatan) → tautan ke `/admin/reports`. Juga alert untuk `Payment` `REFUND_DUE`. |
| FR-ADM-06 | Grafik **Peak Hours** (Recharts bar) | Untuk setiap jam 10–23 (dan 00–05 jika ada sesi begadang): rata-rata jumlah unit yang terisi pada jam tersebut sepanjang periode; filter hari (semua/weekday/weekend). |
| FR-ADM-07 | Grafik **Omzet Sewa Unit vs F&B** (Recharts stacked bar/line per hari) | Sewa = Σ `BookingCharge.amount` dari booking `COMPLETED` (per tanggal checkout) + DP hangus no-show. F&B = Σ subtotal `FnbOrderItem` dari order `DELIVERED` (Open-Tab sesi `COMPLETED` + Counter Sale). Paket jam & turnamen ditampilkan sebagai seri terpisah opsional. |

#### 4.5.2 Manajemen Unit & Maintenance (`/admin/units`)

| ID | Requirement |
|---|---|
| FR-ADM-10 | CRUD unit: kode (unik, mis. `PS5-03`), nama tampilan, zona, tipe konsol (`PS4`/`PS5`), spesifikasi layar, kapasitas pemain, stik bawaan, maks stik ekstra, posisi denah (`gridRow`, `gridCol`), catatan. |
| FR-ADM-11 | Toggle `MAINTENANCE` ↔ `ACTIVE`. Ditolak jika ada sesi `ACTIVE` di unit. Jika ada booking `CONFIRMED`/`PENDING_PAYMENT` mendatang atau blok turnamen aktif, tampilkan daftarnya dan minta konfirmasi; booking tersebut ditandai "perlu pindah unit" di antrean operator. Perubahan tercatat di `AuditLog`. |
| FR-ADM-12 | Hapus = soft delete (`isActive = false`), ditolak jika ada booking mendatang/aktif atau blok turnamen aktif. |

#### 4.5.3 Katalog Game & Mapping (`/admin/games`)

| ID | Requirement |
|---|---|
| FR-ADM-20 | CRUD game: judul, slug (unik, otomatis dari judul), genre, URL cover (opsional), maks pemain, flag `isPopular`. |
| FR-ADM-21 | Mapping multi-select unit yang menginstal game (juga dapat diedit dari sisi unit). Disimpan di `UnitGame`; penggantian mapping dilakukan dalam satu transaksi (hapus yang tidak dipilih, tambah yang baru). |

#### 4.5.4 Dynamic Pricing & Paket Jam (`/admin/pricing`)

| ID | Requirement |
|---|---|
| FR-ADM-30 | Matriks tarif per jam: zona × (`WEEKDAY`, `WEEKEND`) (`RateRule`, unik per kombinasi). |
| FR-ADM-31 | CRUD paket durasi hemat (`DurationPackage`): nama, zona, aturan hari, durasi menit, harga, `fixedStartTime` (opsional), `isOvernight` (paket begadang), aktif/nonaktif. |
| FR-ADM-32 | CRUD paket deposit jam (`PrepaidPackage`): nama, menit, harga, urutan, aktif/nonaktif. Edit `Zone.balanceMultiplier`. |
| FR-ADM-33 | Edit parameter bisnis di §4.0. Semua perubahan tarif/parameter tercatat di `AuditLog` dan tidak memengaruhi transaksi yang sudah dibuat (snapshot). |

#### 4.5.5 Manajemen Menu F&B & Add-On (`/admin/fnb`)

| ID | Requirement |
|---|---|
| FR-ADM-40 | CRUD `MenuItem`: nama, kategori (`FOOD`/`DRINK`/`ADDON`), harga jual, stok sederhana (`Int`, `null` = tidak dilacak — default untuk `ADDON`), `isControllerAddon` (tarif ekstra stik; tepat satu item aktif boleh bertanda ini), aktif/nonaktif, urutan. |
| FR-ADM-41 | Penyesuaian stok (restock / koreksi) dengan catatan → `AuditLog`. Indikator stok menipis (≤ 5). |
| FR-ADM-42 | Item tidak dihapus permanen bila pernah terjual (soft delete via `isActive = false`). |

#### 4.5.6 Manajemen Turnamen Lounge (`/admin/tournaments`)

| ID | Requirement |
|---|---|
| FR-TRN-01 | CRUD turnamen: judul, game, deskripsi, aturan, tanggal & jam mulai–selesai, format **Single Elimination** (tetap), kapasitas `4`/`8`/`16`, biaya pendaftaran (Rp, 0 = gratis), `entryFeeMinutes` (opsional, untuk bayar dengan saldo jam), info hadiah, dan multi-select **Unit Konsol yang Dipakai**. |
| FR-TRN-02 | Status: `DRAFT` → (Publikasikan) `OPEN_REGISTRATION` → (Tutup & Generate) `ONGOING` → (Final selesai) `COMPLETED`. `DRAFT`/`OPEN_REGISTRATION` dapat → `CANCELLED`. |
| FR-TRN-03 | **Publikasi** membuat/mengaktifkan `TournamentUnitBlock` untuk setiap unit terpilih pada rentang `[startAt, endAt)` melalui overlap engine (lock semua unit terpilih, urutan id). Jika bentrok dengan booking aktif → gagal dengan daftar booking yang bentrok (kode, unit, jam) agar admin memilih unit lain atau mengubah jadwal. |
| FR-TRN-04 | Tombol **"Tutup Pendaftaran & Generate Bracket"** (§5.10): expire hold `PENDING_PAYMENT`, random seeding peserta `CONFIRMED`, penempatan `BYE` seimbang pada seed teratas, pembentukan seluruh node match hingga Final, auto-advance penerima `BYE`, status → `ONGOING` — semua dalam satu transaksi atomik. Minimal 2 peserta terkonfirmasi. |
| FR-TRN-05 | **Koreksi Skor Admin**: mengubah skor/pemenang/`winReason` match `COMPLETED` (non-`BYE`) **hanya jika** match berikutnya (`nextMatchId`) belum `COMPLETED`. Jika pemenang berubah, slot peserta di match berikutnya diganti secara atomik. Alasan koreksi wajib → `AuditLog`. Koreksi match Final pada turnamen `COMPLETED` diizinkan dan memperbarui juara 1 & 2. |
| FR-TRN-06 | Batalkan turnamen: registrasi aktif → `CANCELLED` dengan refund (saldo → `REFUND`; Midtrans → `REFUND_DUE`), blok unit tidak aktif lagi. |

| ID | Aturan |
|---|---|
| BR-TRN-01 | Kapasitas ∈ {4, 8, 16}. Saat `OPEN_REGISTRATION`, kapasitas tidak boleh diturunkan di bawah jumlah registrasi aktif. |
| BR-TRN-02 | `TournamentUnitBlock` hanya memblokir sistem booking ketika status turnamen `OPEN_REGISTRATION` atau `ONGOING`. `DRAFT` belum memblokir; `COMPLETED`/`CANCELLED` melepas blok (unit bisa dipakai lagi meski turnamen selesai lebih awal). |
| BR-TRN-03 | Perubahan jadwal/unit saat `OPEN_REGISTRATION` wajib melewati overlap engine ulang. Saat `ONGOING`, jadwal & unit hanya boleh diperpanjang `endAt` (juga via overlap engine). |
| BR-TRN-04 | Registrasi ditutup otomatis untuk pendaftar baru saat `now ≥ startAt` walau status masih `OPEN_REGISTRATION`. |
| BR-TRN-05 | Hanya akun `CUSTOMER` yang dapat menjadi peserta. |
| BR-TRN-06 | Saat generate, hold `PENDING_PAYMENT` yang masih valid di-`EXPIRED`; settlement yang terlambat → `REFUND_DUE` (EC-TRG-02). |

#### 4.5.7 Audit Shift & Laporan Transaksi (`/admin/reports`)

| ID | Requirement |
|---|---|
| FR-ADM-50 | Tab **Shift**: riwayat shift (operator, buka/tutup, modal awal, expected, actual, variance, non-tunai, catatan), filter tanggal & operator, sorot `variance ≠ 0`. |
| FR-ADM-51 | Tab **Transaksi**: semua `Payment` dengan filter tanggal, purpose (`BOOKING`, `CHECKOUT`, `PACKAGE_PURCHASE`, `TOURNAMENT_FEE`, `COUNTER_SALE`), metode, status; detail tertaut ke booking/order/registrasi. |
| FR-ADM-52 | Tab **Refund**: `Payment` `REFUND_DUE` dengan aksi "Tandai Sudah Direfund" (catatan wajib) → `REFUNDED`. |
| FR-ADM-53 | Tab **Audit Log**: aksi sensitif (koreksi skor, toggle maintenance, perubahan tarif/stok, void F&B, no-show, tutup shift). |
| FR-ADM-54 | **Ekspor CSV** sesuai filter aktif via Route Handler (streaming), UTF-8 dengan BOM, setiap sel di-escape terhadap **CSV formula injection** (§9.1). |
| FR-ADM-55 | **Manajemen Operator** (sub-bagian): buat akun operator, reset password, nonaktifkan. |

---

## 5. Technical Architecture & Engineering Specifications

### 5.1 Tech Stack

| Lapisan | Pilihan | Catatan |
|---|---|---|
| Framework | Next.js (App Router) + TypeScript (`strict: true`) | Server Components untuk halaman data; Server Actions untuk mutasi; Route Handlers untuk webhook, polling, CSV. |
| UI | Tailwind CSS, shadcn/ui, Lucide React, Recharts, `qrcode.react` | Keputusan visual di `DESIGN_SYSTEM.md`. |
| Database | PostgreSQL 16 via `docker-compose.yml`, port host **`5434:5432`** | Menghindari bentrok dengan proyek lain di 5432/5433. |
| ORM | Prisma ORM | Raw SQL hanya via tagged template `$queryRaw`/`$executeRaw` (parameterized); `$queryRawUnsafe` dilarang. |
| Auth | Auth.js (NextAuth v5) Credentials + JWT session, `bcryptjs` | Role disimpan di token JWT; di-refresh dari DB pada aksi sensitif. |
| Validasi | Zod — skema dibagi (`src/lib/validators`) dan dipakai di client (form) & server (aksi). | Server selalu memvalidasi ulang. |
| Pembayaran | Midtrans Snap (Sandbox) — REST via `fetch` + Snap.js di client | Tanpa SDK tambahan; cukup 2 endpoint (create transaction, status). |
| Testing | Vitest (unit + integrasi DB) | Uji konkurensi terhadap DB test di Docker yang sama (database terpisah). |

### 5.2 Arsitektur Tingkat Tinggi

```mermaid
flowchart LR
  subgraph Client["Browser (Guest / Customer / Operator / Admin)"]
    RSC["Server Components (render)"]
    CC["Client Components (form, timer, polling, Snap.js)"]
  end
  subgraph Next["Next.js App Router (Node runtime)"]
    MW["Middleware (route RBAC)"]
    SA["Server Actions (guard + Zod)"]
    RH["Route Handlers (/api/*)"]
    SVC["Service Layer (business rules, transactions)"]
  end
  DB[("PostgreSQL 16 :5434")]
  MT["Midtrans Snap Sandbox"]
  CC -->|"mutasi"| SA
  CC -->|"polling GET"| RH
  RSC --> SVC
  SA --> SVC
  RH --> SVC
  SVC -->|"Prisma $transaction + FOR UPDATE"| DB
  SVC -->|"create Snap token / status API"| MT
  MT -->|"POST /api/webhooks/midtrans"| RH
  CC -->|"snap.pay(token)"| MT
```

**Aturan lapisan**

1. **Page/Component** hanya memanggil query read-only atau Server Action.
2. **Server Action / Route Handler** = boundary: autentikasi, `requireRole`, parse Zod, panggil satu fungsi service, kembalikan `ActionResult`, `revalidatePath`.
3. **Service** (`src/server/services/*`) = satu-satunya tempat aturan bisnis dan `prisma.$transaction`. Fungsi service menerima `actor` (id + role) untuk audit & cek kepemilikan.
4. **Fungsi murni** (pricing, overlap predicate, bracket generator, state machine, CSV escape, signature) dipisah di `src/server/domain/*` agar bisa diuji unit tanpa DB.

### 5.3 Rencana Struktur Proyek

> [!NOTE]
> Struktur ini adalah rencana untuk fase implementasi; belum ada folder yang dibuat.

```text
paddock/
├─ docker-compose.yml            # postgres:16, "5434:5432"
├─ .env.example
├─ prisma/
│  ├─ schema.prisma
│  ├─ migrations/                # termasuk SQL tambahan (§6.3)
│  └─ seed.ts
├─ src/
│  ├─ app/
│  │  ├─ (public)/               # /, /floor-plan, /tournaments, /tournaments/[id]
│  │  ├─ (auth)/                 # /login, /register
│  │  ├─ (customer)/             # /dashboard, /booking/new, /bookings, /bookings/[id], /packages, /profile
│  │  ├─ operator/               # /operator, /operator/bookings, /operator/tournaments, /operator/shift, /operator/receipt/[id]
│  │  ├─ admin/                  # /admin, /admin/units, /admin/games, /admin/pricing, /admin/fnb, /admin/tournaments, /admin/reports
│  │  └─ api/
│  │     ├─ auth/[...nextauth]/route.ts
│  │     ├─ floor-plan/route.ts
│  │     ├─ operator/board/route.ts
│  │     ├─ tournaments/[id]/bracket/route.ts
│  │     ├─ webhooks/midtrans/route.ts
│  │     ├─ admin/reports/export/route.ts
│  │     └─ cron/expire-holds/route.ts
│  ├─ components/                # ui/ (shadcn), shared/, per-domain
│  ├─ lib/                       # auth.ts, prisma.ts, time.ts, money.ts, validators/
│  └─ server/
│     ├─ actions/                # *.actions.ts per domain
│     ├─ services/               # booking, session, fnb, shift, payment, ledger, tournament, analytics, catalog
│     └─ domain/                 # pricing.ts, overlap.ts, bracket.ts, state-machine.ts, csv.ts, midtrans-signature.ts
└─ tests/                        # unit + integration (concurrency)
```

### 5.4 Strategi Locking & Urutan Lock Global

Untuk mencegah deadlock, setiap transaksi yang mengunci lebih dari satu jenis baris WAJIB mengikuti urutan ini:

`Payment` → `Tournament` → `ConsoleUnit` (urut `id` ascending) → `Booking` → `User` (saldo) → `MenuItem` (urut `id` ascending, via conditional update)

Isolasi transaksi: default PostgreSQL `READ COMMITTED` + `SELECT … FOR UPDATE` eksplisit. Timeout transaksi Prisma interaktif: `timeout: 10_000`, `maxWait: 5_000`.

### 5.5 Atomic Interval Overlap Detection

**Predikat bentrok (half-open interval `[start, end)`):** `newStart < existingEnd AND newEnd > existingStart`. Sesi yang berakhir tepat 19:00 tidak bentrok dengan booking yang mulai 19:00.

**Dipakai oleh:** `createBooking`, `createWalkIn`, `extendSession`, `transferUnit`, `publishTournament`, `updateTournamentSchedule`, revive booking pada settlement terlambat.

**Prosedur `assertUnitFree(tx, unitId, newStart, newEnd, { excludeBookingId?, excludeTournamentId? })`:**

```sql
-- 1) Kunci baris unit (serialisasi semua penulis untuk unit ini)
SELECT id, status, "isActive" FROM "ConsoleUnit" WHERE id = $unitId FOR UPDATE;
-- tolak jika status = 'MAINTENANCE' atau isActive = false  → UNIT_UNAVAILABLE

-- 2) Bersihkan hold kedaluwarsa milik unit ini (menjaga exclusion constraint §6.3 tetap valid)
--    Payment PENDING terkait ikut di-set EXPIRED dalam transaksi yang sama.
UPDATE "Booking" SET status = 'EXPIRED', "updatedAt" = now()
 WHERE "unitId" = $unitId AND status = 'PENDING_PAYMENT' AND "expiresAt" < now();

-- 3) Cek bentrok dengan booking aktif
SELECT id, code, "startAt", "endAt", status FROM "Booking"
 WHERE "unitId" = $unitId
   AND id IS DISTINCT FROM $excludeBookingId
   AND status IN ('PENDING_PAYMENT','CONFIRMED','ACTIVE')
   AND NOT (status = 'PENDING_PAYMENT' AND "expiresAt" < now())
   AND "startAt" < $newEnd
   AND (CASE WHEN status = 'ACTIVE' THEN GREATEST("endAt", now()) ELSE "endAt" END) > $newStart
 LIMIT 5;

-- 4) Cek bentrok dengan blok turnamen aktif
SELECT b.id, t.title, b."startAt", b."endAt" FROM "TournamentUnitBlock" b
  JOIN "Tournament" t ON t.id = b."tournamentId"
 WHERE b."unitId" = $unitId
   AND b."tournamentId" IS DISTINCT FROM $excludeTournamentId
   AND t.status IN ('OPEN_REGISTRATION','ONGOING')
   AND b."startAt" < $newEnd AND b."endAt" > $newStart
 LIMIT 5;
```

Jika langkah 3 atau 4 mengembalikan baris → lempar `SLOT_CONFLICT` dengan detail konflik (tanpa data pribadi untuk endpoint customer). Seluruh langkah + insert/update booking berada di **satu** `prisma.$transaction(async (tx) => …)`.

> [!IMPORTANT]
> `GREATEST("endAt", now())` untuk booking `ACTIVE` memastikan sesi yang sedang **overtime** tetap dianggap menempati unit, sehingga walk-in / transfer ke unit tersebut tidak mungkin lolos sebelum checkout.

**Helper turunan:**

- `getMaxSafeDuration(unitId, from)` → menit hingga awal konflik berikutnya atau jam tutup (dipakai walk-in & UI slot picker). Hanya untuk tampilan; keputusan final tetap `assertUnitFree`.
- `findAlternativeUnits(from, to, preferZoneId)` → unit aktif non-maintenance yang lolos predikat (query tanpa lock untuk saran; lock dilakukan saat transfer dieksekusi).
- `getUnitTimeline(unitId, date)` → segmen terisi untuk drawer floor plan & slot picker.

**Pertahanan berlapis (defense in depth):** exclusion constraint PostgreSQL pada `Booking` (§6.3) menolak tumpang tindih di level DB walaupun ada bug di service. Pelanggaran constraint (`23P01`) dipetakan menjadi `SLOT_CONFLICT`.

### 5.6 Booking & Tournament Slot Hold Expiration

| Entitas | Status hold | `expiresAt` | Efek saat kedaluwarsa |
|---|---|---|---|
| `Booking` (online, Midtrans) | `PENDING_PAYMENT` | `createdAt + holdMinutes` | → `EXPIRED`, slot terlepas, `Payment` → `EXPIRED` |
| `TournamentRegistration` (berbayar, Midtrans) | `PENDING_PAYMENT` | `createdAt + holdMinutes` | → `EXPIRED`, kuota terlepas, `Payment` → `EXPIRED` |
| `PackagePurchase` | `PENDING_PAYMENT` | `createdAt + holdMinutes` | → `EXPIRED`, `Payment` → `EXPIRED` |

**Tiga lapis penegakan:**

1. **Query-time (wajib, sumber kebenaran):** setiap query ketersediaan/kuota/status mengabaikan record `status = 'PENDING_PAYMENT' AND expiresAt < now()`. Sistem benar walaupun cleanup tidak pernah jalan.
2. **In-transaction cleanup:** overlap engine (langkah 2) dan registrasi turnamen menandai hold kedaluwarsa pada scope yang dikunci sebagai `EXPIRED`.
3. **Helper `expireStaleHolds()`** — memproses ketiga entitas secara batch; dipanggil (a) secara oportunistik oleh polling board/floor plan maksimal sekali per 60 detik per proses, dan (b) oleh `POST /api/cron/expire-holds` (dilindungi header `Authorization: Bearer ${CRON_SECRET}`) untuk scheduler eksternal opsional.

Snap transaction dibuat dengan `expiry: { unit: "minute", duration: holdMinutes }` agar Midtrans ikut mengakhiri transaksi pada waktu yang sama.

### 5.7 Strict Session State Machine

```mermaid
stateDiagram-v2
  [*] --> PENDING_PAYMENT: online + Midtrans
  [*] --> CONFIRMED: online + saldo jam
  [*] --> ACTIVE: walk-in
  PENDING_PAYMENT --> CONFIRMED: settlement / capture
  PENDING_PAYMENT --> CANCELLED: user batal / webhook cancel
  PENDING_PAYMENT --> EXPIRED: hold habis / webhook expire, deny, failure
  CONFIRMED --> ACTIVE: check-in
  CONFIRMED --> CANCELLED: user batal (>= cutoff)
  CONFIRMED --> NO_SHOW: operator setelah grace period
  ACTIVE --> COMPLETED: checkout
  COMPLETED --> [*]
  CANCELLED --> [*]
  EXPIRED --> [*]
  NO_SHOW --> [*]
```

```ts
// src/server/domain/state-machine.ts (spesifikasi)
const BOOKING_TRANSITIONS = {
  PENDING_PAYMENT: ["CONFIRMED", "CANCELLED", "EXPIRED"],
  CONFIRMED: ["ACTIVE", "CANCELLED", "NO_SHOW"],
  ACTIVE: ["COMPLETED"],
  COMPLETED: [], CANCELLED: [], EXPIRED: [], NO_SHOW: [],
} as const satisfies Record<BookingStatus, readonly BookingStatus[]>;

export function assertTransition(from: BookingStatus, to: BookingStatus): void {
  if (!BOOKING_TRANSITIONS[from].includes(to)) throw new DomainError("INVALID_TRANSITION", { from, to });
}
```

- **Initial state** yang sah: `PENDING_PAYMENT` (online Midtrans), `CONFIRMED` (online saldo jam), `ACTIVE` (walk-in). Tidak ada jalur lain.
- Setiap update status dilakukan dengan **compare-and-set**: `UPDATE … SET status = $to WHERE id = $id AND status = $from` dan periksa `count = 1`; jika 0 → `INVALID_TRANSITION` (mencegah race dua kasir/webhook).
- Tidak ada "revive": `EXPIRED` → `CONFIRMED` dilarang (terminal state). Penanganan settlement terlambat (EC-BKG-02): jika booking **masih** `PENDING_PAYMENT` walau `expiresAt` sudah lewat (cleanup belum menyentuhnya), handler mengunci unit, menjalankan `assertUnitFree` dengan `excludeBookingId`, lalu jika bebas → `CONFIRMED` (transisi sah). Jika booking sudah `EXPIRED`/`CANCELLED` atau slot sudah terisi → booking tidak berubah dan `Payment` → `REFUND_DUE`.

State machine sejenis (dengan compare-and-set) berlaku untuk:

| Entitas | Transisi |
|---|---|
| `TournamentRegistration` | `PENDING_PAYMENT` → `CONFIRMED`/`CANCELLED`/`EXPIRED`; `CONFIRMED` → `CANCELLED` (hanya saat `OPEN_REGISTRATION` atau turnamen dibatalkan) |
| `Tournament` | `DRAFT` → `OPEN_REGISTRATION`/`CANCELLED`; `OPEN_REGISTRATION` → `ONGOING`/`CANCELLED`; `ONGOING` → `COMPLETED` |
| `FnbOrder` | `PENDING_DELIVERY` → `DELIVERED`/`CANCELLED` |
| `Payment` | `PENDING` → `SETTLED`/`EXPIRED`/`CANCELLED`/`FAILED`; `SETTLED` → `REFUND_DUE`; `REFUND_DUE` → `REFUNDED` |
| `Match` | `PENDING` → `READY`/`BYE`; `READY` → `COMPLETED`. Koreksi admin memperbarui skor/pemenang match `COMPLETED` tanpa mengubah statusnya (§5.10.4). |
| `CashierShift` | `OPEN` → `CLOSED` |

### 5.8 Pricing Engine (`src/server/domain/pricing.ts`, fungsi murni)

```text
dayType(startAt)            = WEEKEND jika hari WIB ∈ {Sabtu, Minggu}, selain itu WEEKDAY
rate                        = RateRule[zoneId, dayType].hourlyRate
rentalPerHour(minutes)      = ceil(rate × minutes / 60)
rentalPackage               = DurationPackage.price  (validasi zona, dayRule, fixedStartTime)
addonAmount                 = extraControllers × controllerAddon.price
totalAmount                 = rental + addonAmount
dpAmount                    = ceil(totalAmount × dpPercent / 100)
balanceMinutesRequired      = ceil(durationMinutes × zone.balanceMultiplier)   // hanya mode per jam
extendAmount                = ceil(rate(zone unit saat ini, dayType(extendStart)) × minutes / 60)
overtimeMinutes             = max(0, checkoutAt − endAt)
overtimeBillable            = overtimeMinutes ≤ overtimeGraceMinutes ? 0 : ceil(overtimeMinutes / overtimeBlockMinutes) × overtimeBlockMinutes
overtimeAmount              = ceil(rate × overtimeBillable / 60)
transferAdjustment          = max(0, ceil((newRate − oldRate) × remainingMinutes / 60))
amountDue (checkout)        = max(0, Σ charges + Σ F&B delivered − paidAmount)
```

- Semua nominal `Int` Rupiah; pembulatan selalu ke atas (`ceil`) di tiap baris, bukan di total, agar baris struk konsisten dengan total.
- `quoteBooking` (server) memakai fungsi yang sama dengan `createBooking`; client tidak pernah menghitung harga sendiri.
- Unit test wajib mencakup: weekday vs weekend, paket vs per jam, paket begadang lintas tengah malam, overtime di batas grace (5 vs 6 menit), transfer naik & turun kelas, pembulatan durasi 90 menit.

### 5.9 Midtrans Snap + Webhook Security & Idempotency

#### 5.9.1 Konfigurasi

| Env | Contoh | Keterangan |
|---|---|---|
| `MIDTRANS_SERVER_KEY` | `SB-Mid-server-…` | **Server only.** Tidak pernah dikirim ke client. |
| `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` | `SB-Mid-client-…` | Untuk Snap.js. |
| `MIDTRANS_IS_PRODUCTION` | `false` | Menentukan base URL: Snap `https://app.sandbox.midtrans.com/snap/v1/transactions`, Core/Status `https://api.sandbox.midtrans.com/v2/{order_id}/status`; Snap.js `https://app.sandbox.midtrans.com/snap/snap.js`. |
| `PAYMENT_SIMULATOR_ENABLED` | `true` (dev/demo) | Wajib `false` jika `MIDTRANS_IS_PRODUCTION=true` (divalidasi saat startup). |

#### 5.9.2 Pembuatan Transaksi

1. Service membuat record bisnis (`Booking`/`TournamentRegistration`/`PackagePurchase`) + `Payment` (`PENDING`) di satu transaksi DB.
2. `orderId` unik ≤ 50 karakter: `BKG-<bookingCode>-<base36 timestamp>`, `PKG-<id8>-<ts>`, `TRN-<id8>-<ts>`.
3. Di luar transaksi DB, panggil Snap API (`Authorization: Basic base64(SERVER_KEY + ":")`) dengan `transaction_details { order_id, gross_amount }`, `item_details` (Σ `price × quantity` **harus** = `gross_amount`), `customer_details`, `expiry { unit: "minute", duration: 15 }`, `callbacks.finish` → halaman detail. Simpan `snapToken` & `redirectUrl`.
4. Jika pemanggilan Snap gagal → `Payment` → `FAILED`, record bisnis → `CANCELLED` (melepas slot), kembalikan `PAYMENT_GATEWAY_ERROR`.
5. Client memanggil `window.snap.pay(token, { onSuccess, onPending, onError, onClose })`. Semua callback hanya memicu refresh/status sync; **tidak ada** perubahan status dari client.

#### 5.9.3 Webhook `POST /api/webhooks/midtrans`

```text
1. Parse JSON body; ambil order_id, status_code, gross_amount, signature_key,
   transaction_status, fraud_status, transaction_id, payment_type.
2. expected = sha512_hex(order_id + status_code + gross_amount + MIDTRANS_SERVER_KEY)
   (gross_amount dipakai persis seperti string yang diterima, mis. "75000.00")
3. Bandingkan dengan crypto.timingSafeEqual → tidak cocok: 403, log peringatan, tidak menyentuh DB.
4. Panggil applyPaymentResult(orderId, normalizedStatus, rawPayload) — lihat 5.9.5.
5. Kembalikan 200 {"ok": true} untuk diproses ATAU sudah diproses sebelumnya.
   order_id tidak dikenal: 404. gross_amount ≠ Payment.amount: 400 + AuditLog (tidak memproses).
```

**Pemetaan status Midtrans → status internal:**

| `transaction_status` | `fraud_status` | Status `Payment` | Efek record bisnis |
|---|---|---|---|
| `capture` | `accept` | `SETTLED` | Confirm |
| `capture` | `challenge` | tetap `PENDING` | Tidak ada (menunggu notifikasi berikutnya) |
| `settlement` | — | `SETTLED` | Confirm |
| `pending` | — | tetap `PENDING` | Tidak ada |
| `deny` / `failure` | — | `FAILED` | Booking/registrasi/pembelian → `EXPIRED` |
| `expire` | — | `EXPIRED` | → `EXPIRED` |
| `cancel` | — | `CANCELLED` | → `CANCELLED` |
| `refund` / `partial_refund` | — | `REFUNDED` | Hanya pencatatan (refund dilakukan manual di dashboard Midtrans) |

#### 5.9.4 Idempotensi

- `applyPaymentResult` membuka transaksi dan mengunci `SELECT … FROM "Payment" WHERE "orderId" = $1 FOR UPDATE` — notifikasi duplikat/bersamaan diserialisasi.
- Jika `Payment.status` sudah final (`SETTLED`, `EXPIRED`, `CANCELLED`, `FAILED`, `REFUND_DUE`, `REFUNDED`) dan status baru tidak menambah informasi → **return tanpa perubahan** (200 OK).
- Efek samping (konfirmasi booking, ledger `PURCHASE`, registrasi `CONFIRMED`) hanya dieksekusi pada transisi `PENDING → SETTLED`, sehingga ledger tidak pernah tercatat dua kali. Ledger juga dilindungi unique constraint `TimeLedger.packagePurchaseId` untuk tipe `PURCHASE` (§6.3).
- Payload terakhir disimpan di `Payment.rawNotification` (JSON) untuk audit.

#### 5.9.5 Jalur Konfirmasi Bersama

```mermaid
sequenceDiagram
  participant C as Customer (Browser)
  participant S as Next.js Server
  participant D as PostgreSQL
  participant M as Midtrans Sandbox
  C->>S: createBooking (Server Action)
  S->>D: TX: lock unit, overlap check, insert Booking PENDING_PAYMENT + Payment PENDING
  S->>M: POST /snap/v1/transactions (expiry 15m)
  M-->>S: token
  S-->>C: token, expiresAt
  C->>M: snap.pay(token)
  M->>S: POST /api/webhooks/midtrans
  S->>S: verify SHA-512 signature
  S->>D: TX: lock Payment, applyPaymentResult (idempotent) -> Booking CONFIRMED
  S-->>M: 200 OK
  C->>S: poll / "Cek Status" -> getMidtransStatus (fallback tanpa webhook)
```

Tiga pemicu memanggil fungsi yang **sama** `applyPaymentResult()`:

1. Webhook terverifikasi.
2. `syncPaymentStatus(paymentId)` — Server Action yang memanggil Midtrans Status API dengan server key (bekerja tanpa tunnel karena koneksi keluar dari server). Dipanggil oleh tombol "Cek Status" dan otomatis saat user kembali dari Snap.
3. `simulatePaymentSuccess(paymentId)` — hanya jika `PAYMENT_SIMULATOR_ENABLED=true`; hanya pemilik payment atau Admin; membuat payload sintetis `settlement` dan menandai `isSimulated = true`. UI menampilkan label "Simulasi".

### 5.10 Single-Elimination Bracket Progression Engine

#### 5.10.1 Model

Setiap `Match`: `roundNumber` (1 = babak pertama), `matchNumber` (1..n per babak), `status` (`PENDING`, `READY`, `COMPLETED`, `BYE`), `winReason` (`NORMAL`, `WALKOVER`, `BYE`), `participantAId` (slot `TOP`), `participantBId` (slot `BOTTOM`), `scoreA`, `scoreB`, `winnerId`, `nextMatchId`, `nextSlot` (`TOP`/`BOTTOM`). Peserta = `TournamentRegistration.id`.

#### 5.10.2 Algoritma Generate (satu transaksi)

```text
Input: tournamentId (status OPEN_REGISTRATION)
1. Lock Tournament FOR UPDATE; assert status = OPEN_REGISTRATION.
2. Expire semua registrasi PENDING_PAYMENT (Payment ikut EXPIRED).
3. P = registrasi CONFIRMED; n = |P|; assert n ≥ 2 (else NOT_ENOUGH_PARTICIPANTS).
4. bracketSize = pangkat dua terkecil ≥ n, dibatasi ≤ capacity
   (contoh: n=6, cap=8 → 8; n=4, cap=8 → 4; n=3 → 4; n=2 → 2).
5. Random seeding: Fisher–Yates shuffle dengan crypto.randomInt → seed 1..n. Simpan Registration.seed.
6. byes = bracketSize − n. Seed 1..byes menerima BYE.
7. Posisi seed standar (seed order) agar BYE tersebar seimbang di kedua sisi bracket:
     order(2) = [1,2]; order(2k) = flatMap(order(k), s => [s, 2k+1−s])
     bracketSize 8 → [1,8, 4,5, 2,7, 3,6] → match R1: (1v8) (4v5) (2v7) (3v6)
   Seed > n berarti slot kosong (BYE).
8. Buat seluruh node: rounds = log2(bracketSize); babak r punya bracketSize / 2^r match.
   Buat dari Final ke babak 1 agar nextMatchId tersedia:
     match (r, m).nextMatchId = match (r+1, ceil(m/2)); nextSlot = m ganjil ? TOP : BOTTOM.
9. Babak 1: isi participantA/B sesuai seed order.
   - Kedua slot terisi → READY.
   - Satu slot kosong → status BYE, winReason BYE, winnerId = peserta yang ada, completedAt = now,
     lalu advance(winner) ke nextMatch.
10. advance(): isi slot nextSlot pada nextMatch; jika kedua slot terisi → READY.
11. Tournament.status = ONGOING, bracketSize, registrationClosedAt = now.
```

Karena `byes ≤ bracketSize/2` (dijamin langkah 4: n > bracketSize/2), tidak pernah ada match babak 1 dengan dua slot kosong.

**Contoh 6 peserta / 8 slot:** byes = 2 → seed 1 dan 2 lolos langsung ke babak 2 (masing-masing di setengah bracket berbeda); 2 match babak 1 berstatus `READY` (4v5, 3v6).

#### 5.10.3 Pengesahan Skor / WO (`recordMatchResult`)

```text
TX: lock Tournament (status ONGOING) → lock Match (status READY)
  - NORMAL: scoreA ≠ scoreB, winner = skor lebih tinggi
  - WALKOVER: winnerId ∈ {A, B}, skor null
  Match → COMPLETED (compare-and-set READY→COMPLETED), recordedById, completedAt
  Jika nextMatchId: isi slot; jika kedua slot terisi → READY
  Jika Final: Tournament → COMPLETED, champion = winner, runnerUp = loser
```

#### 5.10.4 Koreksi Admin (`correctMatchResult`)

```text
TX: lock Tournament → lock Match (COMPLETED, winReason ≠ BYE) → lock nextMatch
  assert nextMatch = null ATAU nextMatch.status ≠ COMPLETED   (else CORRECTION_LOCKED)
  Update skor/winReason/winner; jika winner berubah:
    ganti slot di nextMatch dengan winner baru (status nextMatch tetap READY jika kedua slot terisi)
  Jika Final: perbarui champion/runnerUp
  AuditLog(before, after, reason)
```

### 5.11 Atomic F&B Stock & Price/Menu Snapshot Integrity

- Pengurangan stok memakai **conditional update** di dalam `prisma.$transaction()` (atomik tanpa read-then-write):
  ```ts
  const res = await tx.menuItem.updateMany({
    where: { id: item.menuItemId, isActive: true, stock: { gte: item.quantity } },
    data: { stock: { decrement: item.quantity } },
  });
  if (res.count !== 1) throw new DomainError("INSUFFICIENT_STOCK", { menuItemId: item.menuItemId });
  ```
  Untuk item dengan `stock = null` (tidak dilacak) dilewati. Item diproses berurutan berdasarkan `menuItemId` ascending.
- **CHECK constraint** `stock IS NULL OR stock >= 0` (§6.3) sebagai jaring pengaman terakhir.
- Titik pengurangan stok: (1) operator menambah Open-Tab (langsung `DELIVERED`), (2) operator mengonfirmasi pesanan mandiri (`PENDING_DELIVERY` → `DELIVERED`), (3) Counter Sale. Pesanan mandiri yang dibatalkan sebelum diantar tidak menyentuh stok; void item `DELIVERED` mengembalikan stok.
- **Snapshot:** `FnbOrderItem.nameSnapshot`, `unitPriceSnapshot`, `subtotal`; `Booking.hourlyRateSnapshot`, `dayTypeSnapshot`, `baseAmount`, `dpAmount`, `zoneCodeSnapshot`; `BookingCharge.unitPriceSnapshot`/`hourlyRateSnapshot`; `PackagePurchase.minutesSnapshot`/`priceSnapshot`; `TournamentRegistration.feeSnapshot`. Laporan historis selalu membaca snapshot, tidak pernah tarif/menu terkini.
- Snapshot harga pesanan mandiri diambil saat dipesan; saat dikonfirmasi operator, harga snapshot tersebut yang ditagihkan.

### 5.12 Append-Only TimeLedger (Saldo Paket Jam)

| Tipe | Tanda `minutes` | Pemicu |
|---|---|---|
| `PURCHASE` | + | Settlement `PackagePurchase` |
| `USAGE` | − | Booking dengan saldo jam; registrasi turnamen dengan saldo jam |
| `REFUND` | + | Pembatalan booking/registrasi yang dibayar saldo; turnamen dibatalkan |

- **Saldo** = `Σ minutes` per user (sumber kebenaran). `balanceAfter` disimpan pada setiap baris untuk tampilan & audit.
- Setiap mutasi: `prisma.$transaction` → `SELECT id FROM "User" WHERE id = $1 FOR UPDATE` → hitung saldo saat ini → validasi (untuk `USAGE`: `balance + minutes ≥ 0`, else `INSUFFICIENT_BALANCE`) → insert baris baru.
- **Append-only ditegakkan DB:** trigger yang menolak `UPDATE`/`DELETE` pada `TimeLedger` (§6.3). Koreksi hanya melalui baris baru.
- Idempotensi: unique partial index pada (`type`, `bookingId`), (`type`, `registrationId`), (`type`, `packagePurchaseId`) untuk mencegah pemotongan/refund ganda atas referensi yang sama.

### 5.13 Shift Cash Reconciliation

```text
expectedCash   = openingCash + Σ Payment.amount WHERE method = CASH AND status = SETTLED AND shiftId = S
qrisTotal      = Σ Payment.amount WHERE method = QRIS_SIM AND status = SETTLED AND shiftId = S
midtransTotal  = Σ Payment.amount WHERE method = MIDTRANS AND status = SETTLED AND settledAt ∈ [openedAt, closedAt)
nonCashTotal   = qrisTotal + midtransTotal
variance       = actualCash − expectedCash        (negatif = kurang, positif = lebih)
```

- `Payment.amount` untuk tunai = nominal tagihan (bukan uang diterima); `cashTendered` & `changeAmount` disimpan terpisah untuk struk.
- Tutup shift dalam satu transaksi: lock shift (`OPEN`), hitung agregat, simpan semua angka sebagai snapshot di baris `CashierShift`, status → `CLOSED`. Shift `CLOSED` immutable.
- Semua `Payment` tunai/QRIS **wajib** memiliki `shiftId` (divalidasi service: shift `OPEN` saat transaksi).

### 5.14 Strategi Real-Time

| Layar | Mekanisme | Interval |
|---|---|---|
| Floor plan, landing counter | Polling `GET /api/floor-plan` (`Cache-Control: no-store`) | 10 detik |
| Operator board | Polling `GET /api/operator/board` | 5 detik + revalidate setelah aksi |
| Bracket turnamen `ONGOING` | Polling `GET /api/tournaments/:id/bracket` | 15 detik |
| Countdown timer | Dihitung di client per detik dari `endAt` + offset (`serverNow − Date.now()` saat payload diterima) | 1 detik (tanpa request) |

Polling dihentikan saat tab tidak terlihat (`document.visibilityState`). WebSocket/SSE di luar cakupan MVP (cukup untuk skala satu lounge).

### 5.15 Waktu & Zona Waktu

- DB: `timestamptz` (UTC). Seluruh "hari operasional", jam buka/tutup, weekend, dan tampilan memakai `Asia/Jakarta`.
- Helper `src/lib/time.ts`: `toWib`, `wibDateAt(date, "HH:mm")`, `dayTypeOf`, `operatingWindow(date)`, `floorToSlot`, `ceilToSlot` — memakai `Intl.DateTimeFormat` dengan `timeZone: "Asia/Jakarta"` (tanpa dependensi tambahan).

### 5.16 Model Error

Semua Server Action mengembalikan:

```ts
type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ErrorCode; message: string; details?: unknown; fieldErrors?: Record<string, string[]> } };
```

Service melempar `DomainError(code, details)`; boundary memetakannya ke `ActionResult`. Error tak terduga dicatat di server log dan dikembalikan sebagai `INTERNAL_ERROR` tanpa stack trace.

### 5.17 Konfigurasi Lingkungan & Docker

```yaml
# docker-compose.yml (rencana)
services:
  db:
    image: postgres:16
    container_name: paddock-db
    environment:
      POSTGRES_USER: paddock
      POSTGRES_PASSWORD: paddock
      POSTGRES_DB: paddock
    ports:
      - "5434:5432"
    volumes:
      - paddock_pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U paddock"]
      interval: 5s
      retries: 10
volumes:
  paddock_pgdata:
```

| Env | Contoh |
|---|---|
| `DATABASE_URL` | `postgresql://paddock:paddock@localhost:5434/paddock?schema=public` |
| `DATABASE_URL_TEST` | `postgresql://paddock:paddock@localhost:5434/paddock_test?schema=public` |
| `AUTH_SECRET` | string acak ≥ 32 byte |
| `AUTH_URL` / `APP_URL` | `http://localhost:3000` |
| `MIDTRANS_SERVER_KEY`, `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY`, `MIDTRANS_IS_PRODUCTION` | lihat §5.9.1 |
| `PAYMENT_SIMULATOR_ENABLED` | `true` |
| `DEMO_MODE` | `true` |
| `CRON_SECRET` | string acak |

Validasi env saat startup dengan Zod (`src/lib/env.ts`); aplikasi gagal start bila env wajib hilang atau kombinasi tidak aman (simulator aktif di production).

---

## 6. Database Schema Blueprint

### 6.1 ERD Ringkas

```mermaid
erDiagram
  User ||--o{ Booking : "membuat"
  User ||--o{ TimeLedger : "memiliki"
  User ||--o{ PackagePurchase : "membeli"
  User ||--o{ TournamentRegistration : "mendaftar"
  User ||--o{ CashierShift : "membuka"
  Zone ||--o{ ConsoleUnit : "mengelompokkan"
  Zone ||--o{ RateRule : "bertarif"
  Zone ||--o{ DurationPackage : "berpaket"
  ConsoleUnit ||--o{ UnitGame : "menginstal"
  Game ||--o{ UnitGame : "terpasang di"
  ConsoleUnit ||--o{ Booking : "dipesan"
  ConsoleUnit ||--o{ TournamentUnitBlock : "diblok"
  Booking ||--o{ BookingCharge : "baris tagihan"
  Booking ||--o{ FnbOrder : "open tab"
  Booking ||--o{ UnitTransfer : "pindah unit"
  Booking ||--o{ Payment : "dibayar"
  FnbOrder ||--o{ FnbOrderItem : "berisi"
  MenuItem ||--o{ FnbOrderItem : "dijual"
  CashierShift ||--o{ Payment : "mencatat"
  CashierShift ||--o{ FnbOrder : "counter sale"
  PrepaidPackage ||--o{ PackagePurchase : "dibeli"
  PackagePurchase ||--o| Payment : "dibayar"
  Tournament ||--o{ TournamentUnitBlock : "memblok"
  Tournament ||--o{ TournamentRegistration : "peserta"
  Tournament ||--o{ Match : "bracket"
  TournamentRegistration ||--o{ Payment : "dibayar"
  Match ||--o| Match : "nextMatch"
```

### 6.2 Prisma Schema (`prisma/schema.prisma`)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ───────────────────────────── ENUMS ─────────────────────────────

enum Role {
  CUSTOMER
  OPERATOR
  ADMIN
}

enum ConsoleType {
  PS4
  PS5
}

enum RoomCategory {
  REGULAR
  VIP
}

enum UnitStatus {
  ACTIVE
  MAINTENANCE
}

enum DayType {
  WEEKDAY
  WEEKEND
}

enum PackageDayRule {
  ANY
  WEEKDAY
  WEEKEND
}

enum BookingSource {
  ONLINE
  WALK_IN
}

enum BookingStatus {
  PENDING_PAYMENT
  CONFIRMED
  ACTIVE
  COMPLETED
  CANCELLED
  EXPIRED
  NO_SHOW
}

enum PaymentPlan {
  DP        // DP via Midtrans
  FULL      // lunas via Midtrans
  BALANCE   // potong saldo paket jam
  POSTPAID  // walk-in, bayar di checkout
}

enum ChargeType {
  RENTAL
  EXTEND
  OVERTIME
  TRANSFER_ADJUSTMENT
  ADDON
  PENALTY
}

enum PaymentPurpose {
  BOOKING           // DP / lunas booking online
  CHECKOUT          // pelunasan di kasir
  PACKAGE_PURCHASE
  TOURNAMENT_FEE
  COUNTER_SALE
}

enum PaymentMethod {
  MIDTRANS
  CASH
  QRIS_SIM
}

enum PaymentStatus {
  PENDING
  SETTLED
  EXPIRED
  CANCELLED
  FAILED
  REFUND_DUE
  REFUNDED
}

enum LedgerType {
  PURCHASE
  USAGE
  REFUND
}

enum MenuCategory {
  FOOD
  DRINK
  ADDON
}

enum FnbOrderType {
  SESSION_TAB
  COUNTER_SALE
}

enum FnbOrderSource {
  CUSTOMER
  OPERATOR
}

enum FnbOrderStatus {
  PENDING_DELIVERY
  DELIVERED
  CANCELLED
}

enum ShiftStatus {
  OPEN
  CLOSED
}

enum PurchaseStatus {
  PENDING_PAYMENT
  PAID
  EXPIRED
  CANCELLED
}

enum TournamentStatus {
  DRAFT
  OPEN_REGISTRATION
  ONGOING
  COMPLETED
  CANCELLED
}

enum RegistrationStatus {
  PENDING_PAYMENT
  CONFIRMED
  CANCELLED
  EXPIRED
}

enum RegistrationPayment {
  FREE
  MIDTRANS
  BALANCE
}

enum MatchStatus {
  PENDING
  READY
  COMPLETED
  BYE
}

enum WinReason {
  NORMAL
  WALKOVER
  BYE
}

enum BracketSlot {
  TOP
  BOTTOM
}

// ───────────────────────────── IDENTITY ─────────────────────────────

model User {
  id           String   @id @default(cuid())
  name         String
  email        String   @unique
  phone        String?
  passwordHash String
  role         Role     @default(CUSTOMER)
  isActive     Boolean  @default(true)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  bookings          Booking[]                @relation("BookingCustomer")
  ledger            TimeLedger[]
  packagePurchases  PackagePurchase[]
  registrations     TournamentRegistration[]
  shifts            CashierShift[]           @relation("ShiftOperator")
  auditLogs         AuditLog[]

  @@index([role])
}

// ───────────────────────────── CATALOG ─────────────────────────────

model Zone {
  id                String       @id @default(cuid())
  code              String       @unique // REG_PS4, REG_PS5, VIP
  name              String               // "Regular PS4"
  roomCategory      RoomCategory
  balanceMultiplier Decimal      @default(1.00) @db.Decimal(4, 2)
  sortOrder         Int          @default(0)

  units            ConsoleUnit[]
  rateRules        RateRule[]
  durationPackages DurationPackage[]
}

model ConsoleUnit {
  id                  String      @id @default(cuid())
  code                String      @unique // "PS5-03"
  name                String
  zoneId              String
  consoleType         ConsoleType
  status              UnitStatus  @default(ACTIVE)
  displaySpec         String              // "TV 55 inci 4K HDR"
  capacity            Int         @default(2) // maks pemain/kursi
  includedControllers Int         @default(2)
  maxExtraControllers Int         @default(2)
  gridRow             Int
  gridCol             Int
  notes               String?
  isActive            Boolean     @default(true) // soft delete
  createdAt           DateTime    @default(now())
  updatedAt           DateTime    @updatedAt

  zone             Zone                  @relation(fields: [zoneId], references: [id])
  games            UnitGame[]
  bookings         Booking[]
  tournamentBlocks TournamentUnitBlock[]
  transfersFrom    UnitTransfer[]        @relation("TransferFrom")
  transfersTo      UnitTransfer[]        @relation("TransferTo")
  matches          Match[]

  @@index([zoneId, isActive])
}

model Game {
  id          String   @id @default(cuid())
  title       String
  slug        String   @unique
  genre       String?
  coverUrl    String?
  maxPlayers  Int?
  isPopular   Boolean  @default(false)
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())

  units       UnitGame[]
  tournaments Tournament[]
}

model UnitGame {
  unitId String
  gameId String

  unit ConsoleUnit @relation(fields: [unitId], references: [id], onDelete: Cascade)
  game Game        @relation(fields: [gameId], references: [id], onDelete: Cascade)

  @@id([unitId, gameId])
  @@index([gameId])
}

// ───────────────────────────── PRICING ─────────────────────────────

model RateRule {
  id         String  @id @default(cuid())
  zoneId     String
  dayType    DayType
  hourlyRate Int

  zone Zone @relation(fields: [zoneId], references: [id])

  @@unique([zoneId, dayType])
}

model DurationPackage {
  id              String         @id @default(cuid())
  name            String                 // "Paket 3 Jam", "Paket Begadang"
  zoneId          String
  dayRule         PackageDayRule @default(ANY)
  durationMinutes Int
  price           Int
  fixedStartTime  String?                // "22:00" (WIB) untuk paket begadang
  isOvernight     Boolean        @default(false)
  isActive        Boolean        @default(true)

  zone     Zone      @relation(fields: [zoneId], references: [id])
  bookings Booking[]

  @@index([zoneId, isActive])
}

model PrepaidPackage {
  id        String  @id @default(cuid())
  name      String          // "Paket 10 Jam"
  minutes   Int
  price     Int
  sortOrder Int     @default(0)
  isActive  Boolean @default(true)

  purchases PackagePurchase[]
}

model Setting {
  id                     Int     @id @default(1) // singleton
  loungeName             String
  loungeAddress          String
  loungePhone            String
  openTime               String  @default("10:00")
  closeTime              String  @default("24:00")
  overnightEndTime       String  @default("06:00")
  slotGranularityMinutes Int     @default(30)
  minBookingMinutes      Int     @default(60)
  minWalkInMinutes       Int     @default(30)
  maxBookingDaysAhead    Int     @default(7)
  holdMinutes            Int     @default(15)
  maxActiveHoldsPerUser  Int     @default(2)
  dpPercent              Int     @default(50)
  cancelCutoffHours      Int     @default(2)
  graceMinutes           Int     @default(15)
  earlyCheckInMinutes    Int     @default(10)
  bookedSoonMinutes      Int     @default(60)
  warningMinutes         Int     @default(10)
  overtimeGraceMinutes   Int     @default(5)
  overtimeBlockMinutes   Int     @default(15)
  updatedAt              DateTime @updatedAt
}

// ───────────────────────────── BOOKING & SESSION ─────────────────────────────

model Booking {
  id                 String        @id @default(cuid())
  code               String        @unique // PADD-XXXX
  source             BookingSource
  status             BookingStatus
  userId             String?               // null untuk walk-in anonim
  walkInName         String?
  walkInPhone        String?
  unitId             String
  zoneCodeSnapshot   String
  startAt            DateTime              // awal reservasi di unit saat ini (diset ulang saat transfer)
  endAt              DateTime
  expiresAt          DateTime?             // hanya untuk PENDING_PAYMENT
  checkedInAt        DateTime?
  checkedOutAt       DateTime?
  paymentPlan        PaymentPlan
  durationPackageId  String?
  dayTypeSnapshot    DayType
  hourlyRateSnapshot Int
  baseAmount         Int                   // sewa awal (per jam / paket)
  dpAmount           Int           @default(0)
  paidAmount         Int           @default(0) // Σ pembayaran SETTLED sebelum checkout
  balanceMinutesUsed Int           @default(0)
  extraControllers   Int           @default(0)
  totalAmount        Int?                  // final saat checkout
  controllersReturned Int?
  handoverNote       String?
  cancelReason       String?
  cancelledAt        DateTime?
  noShowAt           DateTime?
  createdById        String?               // operator untuk walk-in
  checkedInById      String?
  checkedOutById     String?
  checkoutShiftId    String?
  createdAt          DateTime      @default(now())
  updatedAt          DateTime      @updatedAt

  user            User?            @relation("BookingCustomer", fields: [userId], references: [id])
  unit            ConsoleUnit      @relation(fields: [unitId], references: [id])
  durationPackage DurationPackage? @relation(fields: [durationPackageId], references: [id])
  charges         BookingCharge[]
  fnbOrders       FnbOrder[]
  transfers       UnitTransfer[]
  payments        Payment[]
  ledgerEntries   TimeLedger[]

  @@index([unitId, startAt, endAt])
  @@index([status, expiresAt])
  @@index([userId, startAt])
  @@index([startAt])
  @@index([checkedOutAt])
}

model BookingCharge {
  id                 String     @id @default(cuid())
  bookingId          String
  type               ChargeType
  description        String             // "Extend 60 menit (WEEKEND)"
  quantity           Int                // menit untuk durasi, unit untuk add-on
  unitPriceSnapshot  Int                // harga per unit (add-on/denda) atau 0
  hourlyRateSnapshot Int?               // untuk RENTAL/EXTEND/OVERTIME/TRANSFER
  amount             Int                // Rupiah final baris ini (≥ 0)
  minutesFromBalance Int        @default(0)
  menuItemId         String?            // referensi add-on stik
  createdById        String?
  createdAt          DateTime   @default(now())

  booking Booking @relation(fields: [bookingId], references: [id], onDelete: Cascade)

  @@index([bookingId])
  @@index([type, createdAt])
}

model UnitTransfer {
  id            String   @id @default(cuid())
  bookingId     String
  fromUnitId    String
  toUnitId      String
  fromStartAt   DateTime         // interval reservasi lama (untuk analitik okupansi)
  transferredAt DateTime @default(now())
  reason        String?
  createdById   String

  booking  Booking     @relation(fields: [bookingId], references: [id], onDelete: Cascade)
  fromUnit ConsoleUnit @relation("TransferFrom", fields: [fromUnitId], references: [id])
  toUnit   ConsoleUnit @relation("TransferTo", fields: [toUnitId], references: [id])

  @@index([bookingId])
}

// ───────────────────────────── PAYMENT & LEDGER ─────────────────────────────

model Payment {
  id                    String         @id @default(cuid())
  orderId               String         @unique // Midtrans order_id atau id internal untuk CASH/QRIS
  purpose               PaymentPurpose
  method                PaymentMethod
  status                PaymentStatus  @default(PENDING)
  amount                Int
  cashTendered          Int?
  changeAmount          Int?
  bookingId             String?
  packagePurchaseId     String?        @unique
  registrationId        String?
  fnbOrderId            String?        @unique
  shiftId               String?
  snapToken             String?
  snapRedirectUrl       String?
  midtransTransactionId String?
  midtransStatus        String?
  rawNotification       Json?
  isSimulated           Boolean        @default(false)
  expiresAt             DateTime?
  settledAt             DateTime?
  refundNote            String?
  refundedAt            DateTime?
  createdById           String?
  createdAt             DateTime       @default(now())
  updatedAt             DateTime       @updatedAt

  booking         Booking?                @relation(fields: [bookingId], references: [id])
  packagePurchase PackagePurchase?        @relation(fields: [packagePurchaseId], references: [id])
  registration    TournamentRegistration? @relation(fields: [registrationId], references: [id])
  fnbOrder        FnbOrder?               @relation(fields: [fnbOrderId], references: [id])
  shift           CashierShift?           @relation(fields: [shiftId], references: [id])

  @@index([status, settledAt])
  @@index([shiftId, method, status])
  @@index([purpose, createdAt])
  @@index([bookingId])
  @@index([registrationId])
}

model PackagePurchase {
  id               String         @id @default(cuid())
  userId           String
  prepaidPackageId String
  minutesSnapshot  Int
  priceSnapshot    Int
  status           PurchaseStatus @default(PENDING_PAYMENT)
  expiresAt        DateTime
  paidAt           DateTime?
  createdAt        DateTime       @default(now())

  user           User           @relation(fields: [userId], references: [id])
  prepaidPackage PrepaidPackage @relation(fields: [prepaidPackageId], references: [id])
  payment        Payment?
  ledgerEntries  TimeLedger[]

  @@index([userId, createdAt])
  @@index([status, expiresAt])
}

model TimeLedger {
  id                String     @id @default(cuid())
  userId            String
  type              LedgerType
  minutes           Int                 // bertanda: PURCHASE/REFUND (+), USAGE (−)
  balanceAfter      Int
  bookingId         String?
  packagePurchaseId String?
  registrationId    String?
  note              String?
  createdById       String?
  createdAt         DateTime   @default(now())

  user            User                    @relation(fields: [userId], references: [id])
  booking         Booking?                @relation(fields: [bookingId], references: [id])
  packagePurchase PackagePurchase?        @relation(fields: [packagePurchaseId], references: [id])
  registration    TournamentRegistration? @relation(fields: [registrationId], references: [id])

  @@index([userId, createdAt])
}

// ───────────────────────────── F&B ─────────────────────────────

model MenuItem {
  id                String       @id @default(cuid())
  name              String
  category          MenuCategory
  price             Int
  stock             Int?                 // null = tidak dilacak
  isControllerAddon Boolean      @default(false)
  isActive          Boolean      @default(true)
  sortOrder         Int          @default(0)
  createdAt         DateTime     @default(now())
  updatedAt         DateTime     @updatedAt

  orderItems FnbOrderItem[]

  @@index([category, isActive])
}

model FnbOrder {
  id            String         @id @default(cuid())
  type          FnbOrderType
  source        FnbOrderSource
  status        FnbOrderStatus
  bookingId     String?                // wajib untuk SESSION_TAB
  shiftId       String?                // wajib untuk COUNTER_SALE
  total         Int
  note          String?
  cancelReason  String?
  createdById   String
  deliveredById String?
  deliveredAt   DateTime?
  cancelledAt   DateTime?
  createdAt     DateTime       @default(now())
  updatedAt     DateTime       @updatedAt

  booking Booking?       @relation(fields: [bookingId], references: [id])
  shift   CashierShift?  @relation(fields: [shiftId], references: [id])
  items   FnbOrderItem[]
  payment Payment?

  @@index([status, type])
  @@index([bookingId])
  @@index([type, deliveredAt])
}

model FnbOrderItem {
  id                String    @id @default(cuid())
  orderId           String
  menuItemId        String
  nameSnapshot      String
  unitPriceSnapshot Int
  quantity          Int
  subtotal          Int
  voidedAt          DateTime?
  voidReason        String?
  voidedById        String?

  order    FnbOrder @relation(fields: [orderId], references: [id], onDelete: Cascade)
  menuItem MenuItem @relation(fields: [menuItemId], references: [id])

  @@index([orderId])
  @@index([menuItemId])
}

// ───────────────────────────── SHIFT ─────────────────────────────

model CashierShift {
  id           String      @id @default(cuid())
  operatorId   String
  status       ShiftStatus @default(OPEN)
  openedAt     DateTime    @default(now())
  openingCash  Int
  closedAt     DateTime?
  closedById   String?
  expectedCash Int?
  actualCash   Int?
  variance     Int?
  qrisTotal    Int?
  midtransTotal Int?
  nonCashTotal Int?
  closingNote  String?

  operator  User       @relation("ShiftOperator", fields: [operatorId], references: [id])
  payments  Payment[]
  fnbOrders FnbOrder[]

  @@index([status])
  @@index([openedAt])
}

// ───────────────────────────── TOURNAMENT ─────────────────────────────

model Tournament {
  id                     String           @id @default(cuid())
  title                  String
  slug                   String           @unique
  gameId                 String
  description            String
  rules                  String
  prizeInfo              String?
  startAt                DateTime
  endAt                  DateTime
  capacity               Int                       // 4 | 8 | 16 (CHECK)
  bracketSize            Int?
  entryFee               Int              @default(0)
  entryFeeMinutes        Int?
  status                 TournamentStatus @default(DRAFT)
  registrationClosedAt   DateTime?
  championRegistrationId String?          @unique
  runnerUpRegistrationId String?          @unique
  createdById            String
  createdAt              DateTime         @default(now())
  updatedAt              DateTime         @updatedAt

  game          Game                     @relation(fields: [gameId], references: [id])
  unitBlocks    TournamentUnitBlock[]
  registrations TournamentRegistration[] @relation("TournamentRegistrations")
  matches       Match[]
  champion      TournamentRegistration?  @relation("Champion", fields: [championRegistrationId], references: [id])
  runnerUp      TournamentRegistration?  @relation("RunnerUp", fields: [runnerUpRegistrationId], references: [id])

  @@index([status, startAt])
}

model TournamentUnitBlock {
  id           String   @id @default(cuid())
  tournamentId String
  unitId       String
  startAt      DateTime // disalin dari Tournament (disinkronkan saat jadwal berubah)
  endAt        DateTime

  tournament Tournament  @relation(fields: [tournamentId], references: [id], onDelete: Cascade)
  unit       ConsoleUnit @relation(fields: [unitId], references: [id])

  @@unique([tournamentId, unitId])
  @@index([unitId, startAt, endAt])
}

model TournamentRegistration {
  id            String              @id @default(cuid())
  tournamentId  String
  userId        String
  status        RegistrationStatus
  paymentMethod RegistrationPayment
  feeSnapshot   Int
  feeMinutesSnapshot Int?
  expiresAt     DateTime?
  seed          Int?
  cancelledAt   DateTime?
  createdAt     DateTime            @default(now())

  tournament    Tournament   @relation("TournamentRegistrations", fields: [tournamentId], references: [id])
  user          User         @relation(fields: [userId], references: [id])
  payments      Payment[]
  ledgerEntries TimeLedger[]
  championOf    Tournament?  @relation("Champion")
  runnerUpOf    Tournament?  @relation("RunnerUp")
  matchesAsA    Match[]      @relation("ParticipantA")
  matchesAsB    Match[]      @relation("ParticipantB")
  matchesWon    Match[]      @relation("Winner")

  @@index([tournamentId, status])
  @@index([userId])
}

model Match {
  id            String       @id @default(cuid())
  tournamentId  String
  roundNumber   Int
  matchNumber   Int
  status        MatchStatus  @default(PENDING)
  participantAId String?                 // slot TOP
  participantBId String?                 // slot BOTTOM
  scoreA        Int?
  scoreB        Int?
  winnerId      String?
  winReason     WinReason?
  nextMatchId   String?
  nextSlot      BracketSlot?
  unitId        String?
  scheduledAt   DateTime?
  completedAt   DateTime?
  recordedById  String?
  createdAt     DateTime     @default(now())
  updatedAt     DateTime     @updatedAt

  tournament   Tournament              @relation(fields: [tournamentId], references: [id], onDelete: Cascade)
  participantA TournamentRegistration? @relation("ParticipantA", fields: [participantAId], references: [id])
  participantB TournamentRegistration? @relation("ParticipantB", fields: [participantBId], references: [id])
  winner       TournamentRegistration? @relation("Winner", fields: [winnerId], references: [id])
  nextMatch    Match?                  @relation("MatchProgression", fields: [nextMatchId], references: [id])
  feederMatches Match[]                @relation("MatchProgression")
  unit         ConsoleUnit?            @relation(fields: [unitId], references: [id])

  @@unique([tournamentId, roundNumber, matchNumber])
  @@index([tournamentId, status])
}

// ───────────────────────────── AUDIT ─────────────────────────────

model AuditLog {
  id         String   @id @default(cuid())
  actorId    String?
  action     String           // "MATCH_SCORE_CORRECTED", "UNIT_MAINTENANCE_ON", ...
  entityType String
  entityId   String
  before     Json?
  after      Json?
  reason     String?
  createdAt  DateTime @default(now())

  actor User? @relation(fields: [actorId], references: [id])

  @@index([entityType, entityId])
  @@index([createdAt])
}
```

### 6.3 SQL Tambahan pada Migrasi (tidak dapat diekspresikan di Prisma Schema)

Ditambahkan sebagai migrasi custom (`prisma migrate dev --create-only` lalu edit SQL):

```sql
-- 1) Exclusion constraint anti-overlap booking (defense in depth)
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "Booking" ADD CONSTRAINT booking_no_overlap
  EXCLUDE USING gist ("unitId" WITH =, tstzrange("startAt", "endAt", '[)') WITH &&)
  WHERE (status IN ('PENDING_PAYMENT', 'CONFIRMED', 'ACTIVE'));
-- Catatan: valid karena overlap engine selalu meng-EXPIRED-kan hold kedaluwarsa pada unit yang dikunci
-- sebelum insert, dan transfer unit mengatur ulang startAt = now (§4.4.4).

-- 2) Integritas nilai
ALTER TABLE "Booking"       ADD CONSTRAINT booking_interval_valid CHECK ("endAt" > "startAt");
ALTER TABLE "MenuItem"      ADD CONSTRAINT menu_stock_non_negative CHECK (stock IS NULL OR stock >= 0);
ALTER TABLE "MenuItem"      ADD CONSTRAINT menu_price_non_negative CHECK (price >= 0);
ALTER TABLE "Tournament"    ADD CONSTRAINT tournament_capacity_valid CHECK (capacity IN (4, 8, 16));
ALTER TABLE "Tournament"    ADD CONSTRAINT tournament_interval_valid CHECK ("endAt" > "startAt");
ALTER TABLE "BookingCharge" ADD CONSTRAINT charge_amount_non_negative CHECK (amount >= 0);
ALTER TABLE "Payment"       ADD CONSTRAINT payment_amount_positive CHECK (amount > 0);
ALTER TABLE "FnbOrderItem"  ADD CONSTRAINT fnb_qty_positive CHECK (quantity > 0);
ALTER TABLE "Match"         ADD CONSTRAINT match_score_non_negative CHECK ((("scoreA" IS NULL) OR "scoreA" >= 0) AND (("scoreB" IS NULL) OR "scoreB" >= 0));

-- 3) Hanya satu shift OPEN secara global
CREATE UNIQUE INDEX cashier_shift_single_open ON "CashierShift" (status) WHERE status = 'OPEN';

-- 4) Hanya satu add-on stik aktif
CREATE UNIQUE INDEX menu_single_controller_addon ON "MenuItem" ("isControllerAddon")
  WHERE "isControllerAddon" = true AND "isActive" = true;

-- 5) Satu registrasi aktif per user per turnamen
CREATE UNIQUE INDEX registration_one_active ON "TournamentRegistration" ("tournamentId", "userId")
  WHERE status IN ('PENDING_PAYMENT', 'CONFIRMED');

-- 6) Idempotensi ledger (tidak ada potong/refund/purchase ganda untuk referensi yang sama)
CREATE UNIQUE INDEX ledger_once_per_booking      ON "TimeLedger" (type, "bookingId")         WHERE "bookingId" IS NOT NULL;
CREATE UNIQUE INDEX ledger_once_per_registration ON "TimeLedger" (type, "registrationId")    WHERE "registrationId" IS NOT NULL;
CREATE UNIQUE INDEX ledger_once_per_purchase     ON "TimeLedger" (type, "packagePurchaseId") WHERE "packagePurchaseId" IS NOT NULL;

-- 7) Ledger append-only
CREATE OR REPLACE FUNCTION time_ledger_block_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'TimeLedger is append-only';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER time_ledger_no_update BEFORE UPDATE OR DELETE ON "TimeLedger"
  FOR EACH ROW EXECUTE FUNCTION time_ledger_block_mutation();
```

> [!WARNING]
> Trigger append-only membuat `prisma migrate reset` tetap aman (tabel di-drop), tetapi seeder **tidak boleh** menghapus baris `TimeLedger` secara individual — gunakan reset penuh (`TRUNCATE … CASCADE` diizinkan karena `TRUNCATE` tidak memicu trigger baris).

### 6.4 Catatan Indeks & Snapshot

| Indeks / Kolom | Alasan |
|---|---|
| `Booking(unitId, startAt, endAt)` + exclusion GiST | Query overlap per unit & floor plan timeline. |
| `Booking(status, expiresAt)` | Cleanup hold & filter hold valid. |
| `Booking(userId, startAt)` | Dashboard & riwayat pelanggan. |
| `TournamentUnitBlock(unitId, startAt, endAt)` | Overlap terhadap blok turnamen. |
| `Payment(shiftId, method, status)` | Agregat rekonsiliasi shift. |
| `Payment(status, settledAt)` | Omzet & total Midtrans per rentang shift. |
| `FnbOrder(status, type)` | Panel "Pesanan Menunggu Diantar". |
| `TimeLedger(userId, createdAt)` | Riwayat mutasi & perhitungan saldo. |
| Kolom snapshot | `Booking.hourlyRateSnapshot`, `dayTypeSnapshot`, `zoneCodeSnapshot`, `baseAmount`, `dpAmount`; `BookingCharge.unitPriceSnapshot`, `hourlyRateSnapshot`; `FnbOrderItem.nameSnapshot`, `unitPriceSnapshot`; `PackagePurchase.minutesSnapshot`, `priceSnapshot`; `TournamentRegistration.feeSnapshot`, `feeMinutesSnapshot`; agregat `CashierShift`. |

---

## 7. API / Server Actions & Webhook Contract Overview

### 7.1 Konvensi

- **Mutasi** = Server Action (`"use server"`) di `src/server/actions/*.actions.ts`. Setiap aksi: `auth()` → `requireRole(...)` → `schema.safeParse(input)` → service → `revalidatePath(...)` → `ActionResult<T>` (§5.16).
- **Route Handler** hanya untuk: webhook eksternal, polling JSON, ekspor CSV, cron, dan Auth.js.
- Semua input tanggal/jam dari client dikirim sebagai ISO 8601 (`2026-12-05T19:00:00+07:00`) atau pasangan `date` + `time` WIB yang dikonversi di server.
- Semua nominal uang `number` bulat Rupiah; semua durasi dalam menit.

### 7.2 Kode Error Standar

| Kode | Arti |
|---|---|
| `UNAUTHENTICATED` / `FORBIDDEN` | Belum login / role tidak berhak atau bukan pemilik resource |
| `VALIDATION_ERROR` | Zod gagal (`fieldErrors` terisi) |
| `NOT_FOUND` | Resource tidak ada (atau disembunyikan untuk mencegah IDOR) |
| `SLOT_CONFLICT` | Interval bentrok dengan booking/blok turnamen (`details.conflicts`, `details.alternatives?`) |
| `UNIT_UNAVAILABLE` | Unit maintenance / nonaktif |
| `OUTSIDE_OPERATING_HOURS` | Melewati jam buka/tutup |
| `PRICE_CHANGED` | Quote berbeda dengan harga final (`details.quote`) |
| `HOLD_LIMIT_REACHED` | Melebihi `maxActiveHoldsPerUser` |
| `HOLD_EXPIRED` | Hold sudah kedaluwarsa |
| `INSUFFICIENT_BALANCE` | Saldo menit kurang (`details.required`, `details.balance`) |
| `INSUFFICIENT_STOCK` | Stok F&B kurang (`details.menuItemId`) |
| `INVALID_TRANSITION` | Pelanggaran state machine / race |
| `CANCEL_WINDOW_PASSED` | Lewat batas pembatalan mandiri |
| `NOT_CHECKIN_WINDOW` | Di luar jendela check-in |
| `GRACE_NOT_PASSED` | No-show sebelum grace period berakhir |
| `SHIFT_NOT_OPEN` / `SHIFT_ALREADY_OPEN` | Status shift tidak sesuai |
| `PENDING_ORDERS_EXIST` | Checkout ditolak karena pesanan `PENDING_DELIVERY` |
| `HANDOVER_REQUIRED` | Checklist stik belum dipenuhi |
| `QUOTA_FULL` / `ALREADY_REGISTERED` / `REGISTRATION_CLOSED` | Registrasi turnamen |
| `NOT_ENOUGH_PARTICIPANTS` | Generate bracket < 2 peserta |
| `MATCH_NOT_READY` / `INVALID_SCORE` / `CORRECTION_LOCKED` | Bracket |
| `PAYMENT_GATEWAY_ERROR` | Midtrans gagal dihubungi |
| `RATE_LIMITED` | Terlalu banyak percobaan |
| `INTERNAL_ERROR` | Error tak terduga |

### 7.3 Route Handlers

| Method & Path | Akses | Request | Response | Catatan |
|---|---|---|---|---|
| `GET /api/floor-plan` | Publik | `?console=&room=&game=` | `FloorPlanPayload` (§7.5) | `no-store`; tanpa PII |
| `GET /api/units/:code/timeline` | Publik | `?date=YYYY-MM-DD` | `{ unit, segments: [{startAt,endAt,kind:"BOOKING"\|"TOURNAMENT",label?}] }` | Untuk drawer & slot picker |
| `GET /api/operator/board` | OPERATOR, ADMIN | — | `OperatorBoardPayload` (§7.5) | Berisi PII seperlunya |
| `GET /api/tournaments/:id/bracket` | Publik | — | `{ tournament, rounds: [{ roundNumber, matches: [...] }] }` | Nama tampilan peserta saja |
| `POST /api/webhooks/midtrans` | Midtrans (signature) | Notifikasi JSON Midtrans | `200 {ok:true}` / `400` / `403` / `404` | §5.9.3 |
| `GET /api/admin/reports/export` | ADMIN | `?type=transactions\|shifts&from=&to=&purpose=&method=&status=` | `text/csv; charset=utf-8` (attachment) | Escape formula injection |
| `POST /api/cron/expire-holds` | `Bearer CRON_SECRET` | — | `{ bookings, registrations, purchases }` (jumlah yang di-expire) | Opsional |
| `GET/POST /api/auth/[...nextauth]` | Auth.js | — | — | Credentials + JWT |

### 7.4 Server Actions per Domain

**Auth & Profil** (`auth.actions.ts`, `profile.actions.ts`)

| Aksi | Role | Input | Output |
|---|---|---|---|
| `registerCustomer` | Guest | `{ name, email, phone, password, confirmPassword, callbackUrl? }` | `{ redirectTo }` |
| `loginWithCredentials` | Guest | `{ email, password, callbackUrl? }` | `{ redirectTo }` |
| `demoLogin` | Guest (`DEMO_MODE`) | `{ role: "CUSTOMER"\|"OPERATOR"\|"ADMIN" }` | `{ redirectTo }` |
| `updateProfile` | Semua login | `{ name, phone }` | `{ user }` |
| `changePassword` | Semua login | `{ currentPassword, newPassword, confirmPassword }` | `{}` |

**Booking & Pembayaran Pelanggan** (`booking.actions.ts`, `payment.actions.ts`)

| Aksi | Role | Input | Output | Error khas |
|---|---|---|---|---|
| `getSlotAvailability` | Publik | `{ unitCode, date }` | `{ slots: [{ time, state }], maxDurationByStart }` | `NOT_FOUND` |
| `quoteBooking` | Publik | `{ unitCode, startAt, durationMinutes?, durationPackageId?, extraControllers }` | `{ lines, totalAmount, dpAmount, balanceMinutesRequired, dayType, savings? }` | `OUTSIDE_OPERATING_HOURS`, `SLOT_CONFLICT` |
| `createBooking` | CUSTOMER | `{ unitCode, startAt, durationMinutes?, durationPackageId?, extraControllers, paymentPlan: "DP"\|"FULL"\|"BALANCE", expectedTotal }` | `{ bookingId, code, status, payment?: { paymentId, snapToken, expiresAt } }` | `SLOT_CONFLICT`, `PRICE_CHANGED`, `HOLD_LIMIT_REACHED`, `INSUFFICIENT_BALANCE`, `PAYMENT_GATEWAY_ERROR` |
| `cancelMyBooking` | CUSTOMER (pemilik) | `{ bookingId, reason? }` | `{ status, refund: { type: "BALANCE"\|"REFUND_DUE"\|"NONE", minutes?, amount? } }` | `CANCEL_WINDOW_PASSED`, `INVALID_TRANSITION` |
| `syncPaymentStatus` | Pemilik / ADMIN | `{ paymentId }` | `{ paymentStatus, entityStatus }` | `PAYMENT_GATEWAY_ERROR` |
| `simulatePaymentSuccess` | Pemilik / ADMIN (simulator aktif) | `{ paymentId }` | `{ paymentStatus, entityStatus }` | `FORBIDDEN` |
| `resumePayment` | Pemilik | `{ paymentId }` | `{ snapToken, expiresAt }` | `HOLD_EXPIRED` |

**Paket Jam** (`package.actions.ts`)

| Aksi | Role | Input | Output |
|---|---|---|---|
| `purchasePackage` | CUSTOMER | `{ prepaidPackageId }` | `{ purchaseId, payment: { paymentId, snapToken, expiresAt } }` |
| `getMyLedger` | CUSTOMER | `{ page }` | `{ balance, entries, total }` |

**F&B Pelanggan** (`fnb.actions.ts`)

| Aksi | Role | Input | Output | Error khas |
|---|---|---|---|---|
| `placeSelfOrder` | CUSTOMER (sesi `ACTIVE` miliknya) | `{ bookingId, items: [{ menuItemId, quantity }], note? }` | `{ orderId, total }` | `INVALID_TRANSITION`, `INSUFFICIENT_STOCK` (cek lunak) |
| `cancelSelfOrder` | CUSTOMER (pemilik) | `{ orderId }` | `{}` | `INVALID_TRANSITION` |

**Turnamen Pelanggan** (`tournament.actions.ts`)

| Aksi | Role | Input | Output | Error khas |
|---|---|---|---|---|
| `registerTournament` | CUSTOMER | `{ tournamentId, method: "FREE"\|"MIDTRANS"\|"BALANCE" }` | `{ registrationId, status, payment? }` | `QUOTA_FULL`, `ALREADY_REGISTERED`, `REGISTRATION_CLOSED`, `INSUFFICIENT_BALANCE` |
| `cancelTournamentRegistration` | CUSTOMER (pemilik) | `{ registrationId }` | `{ status, refund }` | `REGISTRATION_CLOSED` |

**Operator — Sesi** (`session.actions.ts`) — semua wajib shift `OPEN`

| Aksi | Input | Output | Error khas |
|---|---|---|---|
| `lookupBookingByCode` | `{ code }` | `{ booking (ringkasan untuk verifikasi) }` | `NOT_FOUND` |
| `checkInBooking` | `{ bookingId }` | `{ booking }` | `NOT_CHECKIN_WINDOW`, `SLOT_CONFLICT` (unit masih terpakai), `INVALID_TRANSITION` |
| `getWalkInOptions` | `{ unitId }` | `{ maxSafeMinutes, nextBlock?, packages, rate }` | `UNIT_UNAVAILABLE` |
| `createWalkIn` | `{ unitId, customerName, customerPhone?, userId?, durationMinutes?, durationPackageId?, extraControllers }` | `{ bookingId, code, endAt }` | `SLOT_CONFLICT` |
| `extendSession` | `{ bookingId, additionalMinutes }` | `{ ok: true, endAt, charge }` **atau** error `SLOT_CONFLICT` dengan `details.alternatives: [{ unitId, code, zone, priceDelta }]` | `SLOT_CONFLICT`, `OUTSIDE_OPERATING_HOURS` |
| `transferUnit` | `{ bookingId, toUnitId, additionalMinutes?, reason? }` | `{ booking, adjustmentCharge? }` | `SLOT_CONFLICT`, `UNIT_UNAVAILABLE` |
| `addExtraController` | `{ bookingId, quantity }` | `{ charge, extraControllers }` | `VALIDATION_ERROR` (melebihi maks) |
| `addTabItems` | `{ bookingId, items: [{ menuItemId, quantity }] }` | `{ orderId, total }` | `INSUFFICIENT_STOCK`, `INVALID_TRANSITION` |
| `deliverSelfOrder` | `{ orderId, adjustedItems?: [{ itemId, quantity }] }` | `{ order }` | `INSUFFICIENT_STOCK`, `INVALID_TRANSITION` |
| `cancelPendingOrder` | `{ orderId, reason }` | `{}` | `INVALID_TRANSITION` |
| `voidTabItem` | `{ orderItemId, reason }` | `{}` | `INVALID_TRANSITION` |
| `getCheckoutSummary` | `{ bookingId }` | `{ lines, fnbLines, overtime, paidAmount, amountDue, expectedControllers }` | — |
| `checkoutSession` | `{ bookingId, controllersReturnedAll: boolean, controllersReturned?, handoverNote?, penaltyAmount?, payment?: { method: "CASH"\|"QRIS_SIM", cashTendered? } }` | `{ booking, paymentId?, changeAmount?, receiptUrl }` | `HANDOVER_REQUIRED`, `PENDING_ORDERS_EXIST`, `INVALID_TRANSITION` |
| `markNoShow` | `{ bookingId }` | `{ booking }` | `GRACE_NOT_PASSED`, `INVALID_TRANSITION` |

**Operator — Counter Sale & Shift** (`counter.actions.ts`, `shift.actions.ts`)

| Aksi | Input | Output | Error khas |
|---|---|---|---|
| `createCounterSale` | `{ items: [{ menuItemId, quantity }], method: "CASH"\|"QRIS_SIM", cashTendered? }` | `{ orderId, total, changeAmount?, receiptUrl }` | `SHIFT_NOT_OPEN`, `INSUFFICIENT_STOCK` |
| `openShift` | `{ openingCash }` | `{ shift }` | `SHIFT_ALREADY_OPEN` |
| `getShiftSummary` | `{}` | `{ shift, cashTotal, qrisTotal, midtransTotal, expectedCash, counts }` | `SHIFT_NOT_OPEN` |
| `closeShift` | `{ shiftId, actualCash, closingNote? }` | `{ shift (dengan variance) }` | `VALIDATION_ERROR` (catatan wajib jika variance ≠ 0), `FORBIDDEN` |

**Operator — Turnamen** (`match.actions.ts`)

| Aksi | Role | Input | Output | Error khas |
|---|---|---|---|---|
| `recordMatchResult` | OPERATOR, ADMIN | `{ matchId, mode: "NORMAL"\|"WALKOVER", scoreA?, scoreB?, winnerRegistrationId? }` | `{ match, nextMatch?, tournamentStatus }` | `MATCH_NOT_READY`, `INVALID_SCORE` |
| `scheduleMatch` | OPERATOR, ADMIN | `{ matchId, unitId?, scheduledAt? }` | `{ match }` | `VALIDATION_ERROR` (unit bukan unit turnamen) |
| `correctMatchResult` | ADMIN | `{ matchId, mode, scoreA?, scoreB?, winnerRegistrationId?, reason }` | `{ match, nextMatch? }` | `CORRECTION_LOCKED` |

**Admin — Master Data & Turnamen** (`admin/*.actions.ts`)

| Aksi | Input ringkas |
|---|---|
| `upsertUnit`, `setUnitMaintenance`, `archiveUnit` | data unit; `{ unitId, maintenance: boolean, confirm: boolean }` |
| `upsertGame`, `setGameUnits`, `archiveGame` | data game; `{ gameId, unitIds[] }` |
| `upsertRateRules` | `{ rules: [{ zoneId, dayType, hourlyRate }] }` |
| `upsertDurationPackage`, `upsertPrepaidPackage`, `updateZoneMultiplier`, `updateSettings` | data masing-masing |
| `upsertMenuItem`, `adjustStock`, `archiveMenuItem` | data item; `{ menuItemId, delta, note }` |
| `upsertTournament` | data turnamen + `unitIds[]` |
| `publishTournament` | `{ tournamentId }` → overlap engine untuk semua unit |
| `closeRegistrationAndGenerateBracket` | `{ tournamentId }` |
| `cancelTournament` | `{ tournamentId, reason }` |
| `markRefunded` | `{ paymentId, note }` |
| `createOperator`, `resetOperatorPassword`, `setOperatorActive` | data akun operator |

### 7.5 Bentuk Payload Polling

```jsonc
// GET /api/floor-plan
{
  "serverNow": "2026-12-05T12:30:05.000Z",
  "summary": { "available": 6, "total": 15, "byZone": { "REG_PS4": 3, "REG_PS5": 2, "VIP": 1 } },
  "zones": [
    {
      "code": "REG_PS5", "name": "Regular PS5", "roomCategory": "REGULAR",
      "units": [
        {
          "code": "PS5-03", "name": "PS5 03", "consoleType": "PS5",
          "gridRow": 1, "gridCol": 3,
          "liveStatus": "IN_SESSION",            // AVAILABLE | IN_SESSION | BOOKED_SOON | MAINTENANCE
          "occupancyReason": "SESSION",          // SESSION | TOURNAMENT | null
          "estimatedEndAt": "2026-12-05T13:30:00.000Z",
          "isOvertime": false,
          "nextStartAt": "2026-12-05T14:00:00.000Z",
          "matchesFilter": true
        }
      ]
    }
  ]
}

// GET /api/operator/board
{
  "serverNow": "…",
  "shift": { "id": "…", "operatorName": "Sari", "openedAt": "…" },  // null jika belum buka shift
  "units": [
    {
      "unitId": "…", "code": "PS5-03", "liveStatus": "IN_SESSION",
      "session": {
        "bookingId": "…", "code": "PADD-7KQ2", "source": "ONLINE",
        "customerName": "Dimas Pratama",
        "checkedInAt": "…", "endAt": "…",
        "alert": "WARNING",                      // NONE | WARNING | OVERTIME
        "runningTotal": 64000, "paidAmount": 30000,
        "controllers": { "included": 2, "extra": 1 },
        "pendingDeliveryCount": 2
      },
      "nextBooking": { "code": "PADD-M3XA", "startAt": "…", "customerName": "Rina" }
    }
  ],
  "pendingOrders": [{ "orderId": "…", "unitCode": "PS5-03", "items": 2, "createdAt": "…" }],
  "lateBookings": [{ "bookingId": "…", "code": "PADD-…", "startAt": "…", "graceEndsAt": "…" }]
}
```

### 7.6 Kontrak Webhook Midtrans (Contoh)

```jsonc
// Request dari Midtrans
POST /api/webhooks/midtrans
Content-Type: application/json
{
  "transaction_time": "2026-12-05 19:02:11",
  "transaction_status": "settlement",
  "transaction_id": "9aed5972-5b6a-401e-894b-a32c91ed1a3a",
  "status_code": "200",
  "signature_key": "<sha512 hex>",
  "payment_type": "qris",
  "order_id": "BKG-PADD-7KQ2-lq3x9a",
  "gross_amount": "37500.00",
  "fraud_status": "accept",
  "currency": "IDR"
}
```

| Kondisi | HTTP | Body | Efek |
|---|---|---|---|
| Signature tidak valid | 403 | `{ "ok": false, "error": "INVALID_SIGNATURE" }` | Tidak ada; log |
| `order_id` tidak dikenal | 404 | `{ "ok": false, "error": "NOT_FOUND" }` | Log |
| `gross_amount` ≠ `Payment.amount` | 400 | `{ "ok": false, "error": "AMOUNT_MISMATCH" }` | AuditLog |
| Diproses pertama kali | 200 | `{ "ok": true }` | Transisi status + efek samping atomik |
| Duplikat / sudah final | 200 | `{ "ok": true, "idempotent": true }` | Tidak ada |

---

## 8. Page & Component Structural Inventory

> [!IMPORTANT]
> Bagian ini **hanya** mendefinisikan struktur halaman, hierarki informasi, komponen fungsional, dan state UI. Palet warna, tipografi, tema terang/gelap, radius, bayangan, ikonografi gaya, dan motion **sengaja tidak ditentukan** — semuanya akan dirumuskan di `DESIGN_SYSTEM.md` setelah referensi UI diberikan. Nama komponen shadcn/ui yang disebut (Dialog, Drawer, Sheet, Table, dll.) adalah primitif perilaku, bukan keputusan visual.

### 8.1 Layout Shell

| Layout | Dipakai oleh | Komponen |
|---|---|---|
| `PublicLayout` | `/`, `/floor-plan`, `/tournaments/*`, `/login`, `/register` | `SiteHeader` (logo teks, nav: Denah, Turnamen; tombol Masuk / menu akun), `SiteFooter` (alamat, jam buka, kontak) |
| `CustomerLayout` | `/dashboard`, `/booking/new`, `/bookings/*`, `/packages`, `/profile` | `CustomerNav` (mobile: navigasi bawah 4–5 item; desktop: header nav), `ActiveSessionBanner` (muncul jika ada sesi `ACTIVE`) |
| `OperatorLayout` | `/operator/*` | `OperatorTopBar` (status shift, cari kode, tombol Walk-In & Counter Sale, jam server), `OperatorSideNav` (Board, Reservasi, Turnamen, Shift) |
| `AdminLayout` | `/admin/*` | `AdminSideNav` (Dashboard, Unit, Game, Tarif, F&B, Turnamen, Laporan, Operator), `AdminTopBar` (pemilih periode bila relevan, menu akun) |
| `PrintLayout` | `/operator/receipt/:id` | Tanpa navigasi; hanya konten struk + tombol Cetak/Tutup yang disembunyikan saat print |

### 8.2 Komponen Bersama (Shared)

| Komponen | Fungsi |
|---|---|
| `UnitStatusBadge` | Label teks + ikon untuk `AVAILABLE`/`IN_SESSION`/`BOOKED_SOON`/`MAINTENANCE` (+ varian `OVERTIME`, `WARNING`) |
| `BookingStatusBadge`, `PaymentStatusBadge`, `TournamentStatusBadge`, `MatchStatusBadge` | Label status konsisten |
| `CountdownTimer` | Hitung mundur dari `endAt` dengan offset server; mode `toStart` / `remaining` / `overtime`; menyiarkan perubahan ambang (warning/overtime) |
| `Money` / `Duration` / `DateTimeWib` | Formatter Rupiah, "X jam Y menit", tanggal-jam WIB |
| `PriceBreakdown` | Daftar baris tagihan + subtotal + potongan + total |
| `QrPass` | QR Code (`qrcode.react`) + kode teks |
| `UnitTimelineBar` | Bar horizontal jam operasional dengan segmen terisi (booking/turnamen) dan penanda "sekarang" |
| `SlotPicker` | Grid slot 30 menit dengan state tersedia/terisi/lewat/terpilih |
| `DurationSelector` | Pilihan durasi / paket dengan item disabled + alasan |
| `QuantityStepper` | Input jumlah (stik ekstra, item F&B) |
| `MenuItemPicker` | Daftar menu per kategori + pencarian + indikator stok/habis + keranjang ringkas |
| `ConfirmDialog` | Konfirmasi aksi destruktif/penting (no-show, checkout, generate bracket, koreksi skor) |
| `EmptyState`, `ErrorState`, `LoadingSkeleton` | State standar untuk setiap daftar/kartu |
| `DataTable` | Tabel dengan sort, filter, paginasi (admin & antrean operator) |
| `FormField` set | Wrapper input + label + pesan error Zod |
| `SandboxNotice` | Keterangan Midtrans Sandbox + tombol simulasi (kondisional) |
| `Toast` | Umpan balik sukses/gagal aksi |
| `ForbiddenPage`, `NotFoundPage` | Halaman 403/404 fungsional |

### 8.3 Inventaris per Rute

#### Publik

| Rute | Bagian / Komponen | State yang wajib ditangani |
|---|---|---|
| `/` | `HeroSection` (judul, value prop, CTA), `LiveAvailabilityCounter` (total + per zona), `PricingSummary` (kartu per zona: weekday/weekend + paket), `PopularGamesStrip` (game + jumlah unit), `UpcomingTournamentBanner`, `QuickCtaSection` | Counter loading; tidak ada turnamen (banner disembunyikan); tidak ada game populer |
| `/floor-plan` | `FloorPlanFilters` (tipe konsol, kategori ruangan, combobox game, toggle tersedia, reset), `FilterResultSummary`, `FloorPlanGrid` → `ZoneSection` → `UnitTile`, `UnitDetailDrawer` (spesifikasi, game list + cari, `UnitTimelineBar`, tarif hari ini, tombol Booking), `LastUpdatedIndicator` | Loading awal; 0 hasil filter; gagal polling (tampilkan data terakhir + indikator); unit maintenance (tombol booking disabled) |
| `/tournaments` | `TournamentStatusTabs`, `TournamentCard` (judul, game, jadwal, kuota, biaya, status) | Tab kosong per status |
| `/tournaments/:id` | `TournamentHeader` (judul, game, jadwal, status, kuota), `TournamentInfoTabs` (Aturan, Hadiah, Unit, Peserta), `RegistrationPanel` (tombol Daftar/Batal/Masuk untuk Daftar, pilihan metode bayar, status registrasi saya, `SandboxNotice`), `BracketTree` → `BracketRound` → `BracketMatchNode` (dua slot, skor, pemenang, label BYE/WO), `ChampionPanel` | Bracket belum dibuat; kuota penuh; pendaftaran ditutup; user sudah terdaftar; hold pembayaran berjalan |
| `/login` | `LoginForm`, `DemoLoginButtons` (3 tombol, kondisional `DEMO_MODE`), tautan ke register yang membawa `callbackUrl` | Error kredensial; rate limited; loading submit |
| `/register` | `RegisterForm` (nama, email, WA, password, konfirmasi) | Email sudah dipakai; validasi per field |

#### Pelanggan

| Rute | Bagian / Komponen | State yang wajib ditangani |
|---|---|---|
| `/dashboard` | `NextBookingCard` (`CountdownTimer`, kode, status, CTA lanjut bayar/lihat pass), `OrderFnbQuickAction` (kondisional sesi `ACTIVE`, badge pesanan pending), `BalanceCard`, `MyTournamentMatchesCard`, `QuickBookShortcuts` | Tidak ada booking; saldo 0; tidak ikut turnamen |
| `/booking/new` | `BookingStepper` (Unit → Waktu → Durasi & Add-on → Pembayaran), `UnitSelector` (dengan prefill), `DatePicker` (H s/d H+7), `SlotPicker`, `DurationSelector`, `ExtraControllerStepper`, `PriceBreakdown` (dari `quoteBooking`), `PaymentMethodSelector` (Saldo / DP / Lunas, item disabled + alasan), `HoldCountdownPanel`, `SnapPaymentLauncher`, `SandboxNotice`, `PaymentStatusChecker` | Slot prefilled tidak lagi tersedia; `PRICE_CHANGED`; `SLOT_CONFLICT` saat submit (tampilkan saran); hold habis; popup Snap ditutup; gagal gateway |
| `/bookings` | `BookingTabs` (Mendatang/Riwayat), `BookingListItem`, `Pagination` | Kosong per tab |
| `/bookings/:id` | `DigitalPass` (`QrPass`, detail unit & jadwal, status), `PaymentSummary`, `CancelBookingAction` (dengan info batas waktu), `SessionTabPanel` (pesanan F&B & status; tombol pesan jika `ACTIVE`), `SelfOrderSheet` (`MenuItemPicker`, catatan, submit), `DigitalReceipt` (setelah `COMPLETED`) | `PENDING_PAYMENT` (lanjut bayar); dibatalkan/expired/no-show (tanpa QR); di luar window pembatalan |
| `/packages` | `PrepaidPackageGrid` (`PackageCard`: menit, harga, harga/jam, tombol beli), `BalanceSummary`, `LedgerTable` (tanggal, tipe, ±menit, saldo setelah, referensi), `SandboxNotice` | Ledger kosong; pembelian pending |
| `/profile` | `ProfileForm`, `ChangePasswordForm` | Password lama salah |

#### Operator

| Rute | Bagian / Komponen | State yang wajib ditangani |
|---|---|---|
| `/operator` | `ShiftStatusBar` / `OpenShiftPrompt`, `BookingCodeSearch` (input fokus-otomatis kompatibel scanner), `SessionBoardGrid` → `ZoneSection` → `SessionUnitCard` (status, `CountdownTimer`, pelanggan, tagihan berjalan, stik, indikator pesanan, aksi cepat), `PendingOrdersPanel`, `UpcomingAndLatePanel`. Drawer/Modal: `CheckInDrawer`, `WalkInDialog` (unit, pelanggan, `DurationSelector` dengan batas aman), `ExtendDialog` → `TransferSuggestionList`, `TransferUnitDialog`, `OpenTabSheet` (`MenuItemPicker`, `ExtraControllerStepper`, daftar item + void), `DeliverOrderDialog`, `CounterSaleDialog` (`MenuItemPicker`, `CashTenderInput` + kembalian, pilihan QRIS simulasi), `CheckoutDrawer` (`PriceBreakdown`, `ControllerHandoverChecklist`, `PenaltyInput`, `PaymentCollector`) | Shift belum dibuka (aksi transaksional disabled + CTA); kode tidak ditemukan; konflik extend dengan alternatif; stok habis; pesanan pending menghalangi checkout; dua kasir memproses sesi yang sama (pesan `INVALID_TRANSITION` + refresh) |
| `/operator/bookings` | `TodayReservationTable` (kode, pelanggan, unit, jam, status bayar, indikator grace), `StatusFilter`, `NoShowAction`, aksi Check-In / Pindah Unit, penanda "unit maintenance — perlu pindah" | Tidak ada reservasi hari ini |
| `/operator/tournaments` | `OngoingTournamentSelector`, `MatchListByRound`, `MatchScoreForm` (`scoreA`, `scoreB`, validasi tidak seri), `WalkoverDialog`, `MatchScheduleForm` (unit & jam), `BracketTree` (read-only, highlight match siap) | Tidak ada turnamen `ONGOING`; match belum `READY` |
| `/operator/shift` | `OpenShiftForm` (modal awal), `ShiftLiveSummary` (tunai, QRIS, Midtrans, jumlah transaksi), `CloseShiftForm` (uang fisik → preview variance → catatan wajib bila ≠ 0), `ShiftHistoryList` | Shift terbuka milik operator lain |
| `/operator/receipt/:id` | `ThermalReceipt` (header lounge, meta, baris item, total, pembayaran, footer), `PrintControls` (pilih 58/80mm, Cetak) | Id tidak ditemukan |

#### Admin

| Rute | Bagian / Komponen | State yang wajib ditangani |
|---|---|---|
| `/admin` | `PeriodSelector`, `KpiCardGrid` (Omzet, Okupansi, Rata-rata Durasi, No-Show), `CashVarianceAlertList`, `RefundDueAlert`, `PeakHoursChart` (Recharts bar + filter weekday/weekend), `RevenueSplitChart` (Recharts: Sewa vs F&B per hari), `UnitOccupancyTable` | Periode tanpa data |
| `/admin/units` | `UnitTable`, `UnitFormDialog` (semua field + posisi denah), `MaintenanceToggle` + `AffectedBookingsDialog`, `ArchiveUnitAction`, `GameMappingQuickEdit` | Konflik toggle (sesi aktif/booking mendatang) |
| `/admin/games` | `GameTable` (judul, genre, jumlah unit, populer), `GameFormDialog`, `UnitMultiSelect` | Slug duplikat |
| `/admin/pricing` | `RateMatrixEditor` (zona × weekday/weekend), `DurationPackageTable` + `DurationPackageFormDialog`, `PrepaidPackageTable` + form, `ZoneMultiplierEditor`, `BusinessSettingsForm` (§4.0) | Validasi angka; perubahan berlaku untuk transaksi baru (keterangan) |
| `/admin/fnb` | `MenuItemTable` (kategori, harga, stok, status, penanda stok menipis), `MenuItemFormDialog`, `StockAdjustDialog` | Item pernah terjual (arsip, bukan hapus) |
| `/admin/tournaments` | `TournamentTable`, `TournamentFormDialog` (field + `UnitMultiSelect` + validasi kapasitas), `PublishAction` + `ConflictListDialog`, `RegistrationList` (status, metode, seed), `GenerateBracketAction` (ringkasan: n peserta, ukuran bracket, jumlah BYE, hold yang akan di-expire), `BracketTree` dengan `ScoreCorrectionDialog` (alasan wajib), `CancelTournamentAction` | Konflik unit saat publikasi; < 2 peserta; koreksi terkunci |
| `/admin/reports` | `ReportTabs` (Shift, Transaksi, Refund, Audit Log, Operator), `ShiftAuditTable`, `TransactionTable` + `TransactionFilters`, `RefundQueue` + `MarkRefundedDialog`, `AuditLogTable`, `CsvExportButton`, `OperatorAccountTable` + form | Filter tanpa hasil; ekspor besar (streaming) |

---

## 9. Non-Functional Requirements

### 9.1 Keamanan

| ID | Requirement |
|---|---|
| NFR-SEC-01 | Password di-hash `bcryptjs` (cost 10). Tidak pernah mengembalikan `passwordHash` dari query mana pun (gunakan `select` eksplisit). |
| NFR-SEC-02 | Otorisasi di **setiap** Server Action & Route Handler (`requireRole`) + cek kepemilikan (`booking.userId === session.user.id`) — middleware bukan satu-satunya pertahanan. Akun `isActive = false` ditolak saat login dan saat aksi. |
| NFR-SEC-03 | Validasi Zod di server untuk semua input (termasuk query string route handler). Batas panjang string (nama ≤ 80, catatan ≤ 500). |
| NFR-SEC-04 | Webhook Midtrans: verifikasi `SHA-512(order_id + status_code + gross_amount + SERVER_KEY)` dengan perbandingan constant-time; validasi `gross_amount` terhadap DB; idempoten. `MIDTRANS_SERVER_KEY` tidak pernah muncul di bundle client atau log. |
| NFR-SEC-05 | **CSV formula injection:** setiap sel yang diawali `=`, `+`, `-`, `@`, `\t`, `\r` diberi prefiks `'`; semua sel dibungkus tanda kutip ganda dengan `"` di-escape menjadi `""`. Diuji unit. |
| NFR-SEC-06 | Raw SQL hanya via tagged template Prisma (parameterized). |
| NFR-SEC-07 | `callbackUrl` hanya menerima path relatif internal (mencegah open redirect). |
| NFR-SEC-08 | Endpoint publik tanpa PII (floor plan, timeline, bracket hanya nama tampilan peserta). Nomor WA di layar operator disamarkan sebagian kecuali saat dibutuhkan. |
| NFR-SEC-09 | Rate limiting in-memory untuk login, register, `createBooking`, `placeSelfOrder` (`shortcut: in-memory per proses, tidak berlaku lintas instance; ganti ke Redis/DB bila deploy multi-instance`). |
| NFR-SEC-10 | Header keamanan via `next.config` (`X-Frame-Options: DENY`, `Referrer-Policy`, `X-Content-Type-Options`, CSP yang mengizinkan domain Snap.js Midtrans). Server Actions memakai proteksi origin bawaan Next.js. |
| NFR-SEC-11 | Simulator pembayaran & demo login dimatikan paksa bila `MIDTRANS_IS_PRODUCTION=true` / `DEMO_MODE` tidak `true`. |
| NFR-SEC-12 | Aksi sensitif tercatat di `AuditLog` (aktor, sebelum/sesudah, alasan). |

### 9.2 Konkurensi & Integritas Data

| ID | Requirement |
|---|---|
| NFR-CON-01 | Semua mutasi multi-tabel dalam `prisma.$transaction` interaktif; lock mengikuti urutan global (§5.4). |
| NFR-CON-02 | **Uji wajib:** 20 panggilan `createBooking` paralel untuk unit & slot yang sama → tepat 1 sukses, 19 `SLOT_CONFLICT`. |
| NFR-CON-03 | **Uji wajib:** 10 registrasi paralel untuk 1 slot kuota tersisa → tepat 1 sukses. |
| NFR-CON-04 | **Uji wajib:** 2 konfirmasi F&B paralel yang masing-masing butuh seluruh sisa stok → tepat 1 sukses; stok akhir ≥ 0. |
| NFR-CON-05 | **Uji wajib:** webhook settlement yang sama dikirim 5x paralel → 1 transisi, 1 baris ledger (untuk paket). |
| NFR-CON-06 | **Uji wajib:** walk-in vs booking online paralel pada interval yang sama → tepat 1 sukses. |
| NFR-CON-07 | State machine dengan compare-and-set; pelanggaran constraint DB (`23P01`, `23505`, `23514`) dipetakan ke kode error domain, bukan 500. |

### 9.3 Performa

| ID | Requirement |
|---|---|
| NFR-PERF-01 | `GET /api/floor-plan` dan `GET /api/operator/board` p95 < 300 ms pada data seeder (≈15 unit, ≈1.500 booking historis) di mesin pengembangan. |
| NFR-PERF-02 | Server action booking/checkout p95 < 500 ms (tidak termasuk latensi Midtrans). |
| NFR-PERF-03 | Query analitik 30 hari < 1,5 detik; agregasi dilakukan di SQL (`GROUP BY`, `generate_series`), bukan di JS atas seluruh baris. |
| NFR-PERF-04 | Polling berhenti saat tab tersembunyi; payload polling < 30 KB. |

### 9.4 Responsivitas & Perangkat

| Area | Target utama | Minimum lebar | Catatan |
|---|---|---|---|
| Publik & Pelanggan | Mobile-first | 360 px | Semua alur booking, pass, pesan F&B, daftar turnamen dapat diselesaikan satu tangan; QR terbaca di layar HP. Floor plan dapat di-scroll/zoom horizontal pada layar sempit. |
| Operator | Tablet landscape & desktop | 768 px (optimal ≥ 1024 px) | Target sentuh ≥ 44 px; semua aksi board dapat dilakukan tanpa pindah halaman; dukung input keyboard/scanner. |
| Admin | Desktop | 1280 px (fungsional hingga 1024 px) | Tabel dengan scroll horizontal pada layar lebih sempit. |
| Struk | Printer thermal 58/80 mm | — | Diuji di print preview Chrome. |

### 9.5 Aksesibilitas

| ID | Requirement |
|---|---|
| NFR-A11Y-01 | Status (unit, booking, match, peringatan timer) tidak boleh hanya dibedakan oleh warna — wajib teks dan/atau ikon. |
| NFR-A11Y-02 | Semua kontrol dapat diakses keyboard, fokus terlihat, Dialog/Drawer memerangkap fokus dan dapat ditutup `Esc` (perilaku shadcn/Radix). |
| NFR-A11Y-03 | Label form eksplisit; pesan error terhubung via `aria-describedby`. |
| NFR-A11Y-04 | `CountdownTimer` tidak mengumumkan setiap detik ke screen reader; hanya perubahan ambang (`aria-live="polite"`). |
| NFR-A11Y-05 | Kontras dan ukuran teks mengikuti WCAG 2.2 AA (nilai konkret ditetapkan di `DESIGN_SYSTEM.md`). |

### 9.6 Keandalan & Observabilitas

| ID | Requirement |
|---|---|
| NFR-REL-01 | Sistem tetap benar jika cleanup hold tidak berjalan (query-time filtering). |
| NFR-REL-02 | Kegagalan Midtrans tidak meninggalkan slot terkunci (record dibatalkan saat gagal membuat token; hold tetap berakhir dalam 15 menit). |
| NFR-REL-03 | Log server terstruktur (JSON) untuk webhook, error domain, dan transaksi gagal; tanpa data rahasia. |
| NFR-REL-04 | Seluruh uang dan menit bilangan bulat; tidak ada floating point dalam perhitungan tagihan (pengali saldo `Decimal` dikonversi dengan `ceil` sekali). |

### 9.7 Testing

| Lapisan | Cakupan minimum |
|---|---|
| Unit (Vitest, tanpa DB) | `pricing.ts`, predikat overlap, `state-machine.ts`, `bracket.ts` (n = 2..16 untuk kapasitas 4/8/16; posisi BYE; jumlah match), verifikasi signature Midtrans, CSV escape, helper waktu WIB (weekend, lintas tengah malam). |
| Integrasi (Vitest + DB `paddock_test`) | Uji konkurensi NFR-CON-02..06, alur webhook (settlement, expire, duplikat, settlement terlambat), checkout lengkap, generate + progresi bracket hingga juara, koreksi skor terkunci, tutup shift variance. |
| Manual demo script | Checklist alur end-to-end per role (Lampiran di README fase 5). |

### 9.8 Demo Seeder Readiness

| ID | Requirement |
|---|---|
| NFR-DEMO-01 | `npm run db:up` (docker compose), `npm run db:reset` (migrate reset + seed), `npm run dev` cukup untuk demo penuh. Seeder deterministik (PRNG dengan seed tetap) dan **relatif terhadap waktu saat seeder dijalankan**, sehingga data "hari ini" selalu relevan. |
| NFR-DEMO-02 | **Akun demo** (password sama, mis. `paddock123`, dicantumkan di README & tombol quick login): `customer@paddock.test` (Dimas Pratama — saldo 7 jam 30 menit, 1 booking `CONFIRMED` nanti malam, 1 sesi `ACTIVE`, terdaftar di turnamen terbuka & berlangsung), `operator@paddock.test` (Sari Wulandari — shift `OPEN` dengan beberapa transaksi), `admin@paddock.test` (Hendra Gunawan). Plus 2 operator lain & ±25 pelanggan bernama Indonesia realistis. |
| NFR-DEMO-03 | **Master data:** 3 zona (`REG_PS4`, `REG_PS5`, `VIP`, multiplier 1.0/1.0/2.0); 15 unit (6 PS4, 6 PS5, 3 VIP PS5), 1 unit `MAINTENANCE`; ±15 game (EA SPORTS FC 25, Tekken 8, eFootball, GTA V, Mortal Kombat 1, Street Fighter 6, NBA 2K25, Marvel's Spider-Man 2, God of War Ragnarök, Gran Turismo 7, It Takes Two, Overcooked! 2, Minecraft, Crash Team Racing, Elden Ring) dengan mapping bervariasi (PS4 tidak memiliki judul eksklusif PS5). |
| NFR-DEMO-04 | **Tarif contoh:** PS4 Rp 8.000/Rp 10.000 per jam; PS5 Rp 12.000/Rp 15.000; VIP Rp 25.000/Rp 30.000 (weekday/weekend). Paket 3 Jam per zona; Paket Begadang 22:00–06:00 per zona. Paket deposit: 5 jam Rp 50.000, 10 jam Rp 90.000, 20 jam Rp 160.000. Add-on stik ekstra Rp 5.000/sesi. |
| NFR-DEMO-05 | **Menu F&B** ±12 item (Indomie Goreng, Indomie Rebus Telur, Nasi Goreng, Kentang Goreng, Roti Bakar, Es Teh Manis, Kopi Susu Gula Aren, Teh Botol, Air Mineral, Kopi Hitam, Es Jeruk, Snack Kentang) dengan stok bervariasi termasuk 1 item stok 0 dan 1 item stok menipis. |
| NFR-DEMO-06 | **Kondisi live "hari ini"** untuk demo board: ≥ 4 sesi `ACTIVE` (1 dengan sisa < 10 menit, 1 `OVERTIME`, 1 dengan pesanan F&B `PENDING_DELIVERY`, 1 walk-in), ≥ 4 booking `CONFIRMED` mendatang (1 berbenturan sehingga extend di unit sebelahnya akan memicu saran pindah unit), 1 booking melewati grace period (siap `NO_SHOW`), 1 booking `PENDING_PAYMENT` aktif (untuk mencoba simulator). |
| NFR-DEMO-07 | **Turnamen:** 1 `OPEN_REGISTRATION` (EA FC 25, 8 slot, 6 terisi, akhir pekan ini, unit diblok); 1 `ONGOING` (Tekken 8, 8 slot, 6 peserta dengan 2 `BYE`, sebagian babak 1 selesai termasuk 1 `WALKOVER`); 1 `COMPLETED` (bulan lalu, juara 1 & 2 terisi). |
| NFR-DEMO-08 | **Historis 30 hari** (±1.500 booking selesai, F&B, counter sale, paket jam, no-show ±5%) dengan pola jam sibuk realistis (puncak 19:00–23:00, weekend lebih ramai) agar grafik Peak Hours & Sewa vs F&B bermakna; ≥ 10 shift `CLOSED` dengan 2 variance ≠ 0; 1 `Payment` `REFUND_DUE`. |
| NFR-DEMO-09 | Seeder tidak memanggil Midtrans; pembayaran historis ditandai `isSimulated = true`. |

---

## 10. Explicit Non-Goals (Out of Scope)

| # | Di luar cakupan | Catatan / pengganti |
|---|---|---|
| 1 | **Sewa konsol bawa pulang harian** — tanpa upload jaminan KTP, tanpa pengiriman kurir, tanpa denda keterlambatan harian. | Fokus murni pemakaian unit di tempat per jam/paket. |
| 2 | **POS ritel penuh** — tanpa barcode scanner produk, SKU/varian kompleks, harga grosir, retur barang, purchase order/supplier, multi-gudang. | F&B = In-Session Open Tab + Quick Counter Sale + stok angka sederhana. |
| 3 | **Integrasi hardware IoT** / pemutus arus TV otomatis. | Live countdown + peringatan di layar kasir. |
| 4 | **Format turnamen lain** (Double Elimination, Swiss, Round Robin), sistem tim/clan multi-pemain, **live chat**. | Hanya Single Elimination 1 lawan 1, kapasitas 4/8/16. |
| 5 | Refund otomatis via Midtrans Refund API. | `REFUND_DUE` → diproses manual → `REFUNDED`. |
| 6 | Multi-cabang / multi-tenant. | Satu lokasi lounge, satu laci kas. |
| 7 | Notifikasi WhatsApp/Email/push, OTP, login sosial, verifikasi email. | Informasi ditampilkan di dashboard. |
| 8 | Program loyalitas/poin, kode promo/voucher, tarif hari libur nasional. | Tarif weekday/weekend + paket saja. |
| 9 | Scan QR via kamera di aplikasi. | Input kode manual atau scanner USB (keyboard wedge). |
| 10 | WebSocket/SSE real-time. | Polling (§5.14). |
| 11 | Pendaftaran turnamen oleh operator atas nama pengunjung tanpa akun. | Peserta wajib akun `CUSTOMER`. |
| 12 | Akuntansi/pajak (PPN, laporan laba rugi), payroll operator. | Laporan transaksi + CSV untuk diolah di luar. |
| 13 | Aplikasi native mobile / PWA offline. | Web responsif. |

---

## 11. Phased Implementation Roadmap

```mermaid
flowchart LR
  F1["Fase 1: Fondasi, Skema, Auth & RBAC"] --> F2["Fase 2: Katalog, Floor Plan & Master Data Admin"]
  F2 --> F3["Fase 3: Booking Engine, Midtrans & Saldo Jam"]
  F3 --> F4["Fase 4: Operasional Kasir, F&B & Shift"]
  F4 --> F5["Fase 5: Mini-Tournament, Analytics & Hardening"]
```

### Fase 1 — Fondasi, Skema Database, Auth & RBAC

**Cakupan**
- Inisialisasi Next.js (App Router, TS strict), Tailwind, shadcn/ui (primitif saja, tanpa keputusan visual final), ESLint, Vitest.
- `docker-compose.yml` PostgreSQL 16 di `5434:5432`; `.env.example`; validasi env Zod.
- `schema.prisma` lengkap (§6.2) + migrasi SQL tambahan (§6.3).
- Seeder dasar: zona, unit, game, mapping, tarif, menu, setting, akun demo.
- Auth.js Credentials + JWT, register, login, logout, middleware RBAC, `requireRole`, halaman 403/404, Quick Demo Login.
- Layout shell untuk 4 zona; `lib/time.ts`, `lib/money.ts`, `DomainError` + `ActionResult`; `state-machine.ts` + unit test.

**Definition of Done**
- [ ] `docker compose up -d` lalu `npm run db:reset` sukses dari nol; DB terhubung di `localhost:5434`.
- [ ] Exclusion constraint, CHECK constraint, partial unique index, dan trigger ledger terbukti aktif (uji SQL singkat).
- [ ] Ketiga tombol demo login mengarahkan ke home role masing-masing; akses rute lintas role ditolak sesuai §3.4 (diuji manual + unit test guard).
- [ ] Register customer dengan `callbackUrl` kembali ke path asal.
- [ ] Unit test state machine & helper waktu WIB lulus; `tsc --noEmit` dan lint bersih.

### Fase 2 — Katalog Publik, Floor Plan & Master Data Admin

**Cakupan**
- `/admin/units`, `/admin/games`, `/admin/pricing` (termasuk setting bisnis), `/admin/fnb` — CRUD lengkap + `AuditLog`.
- Service status live unit (§4.1.2), `GET /api/floor-plan`, `GET /api/units/:code/timeline`.
- `/` (landing fungsional), `/floor-plan` (grid, filter, drawer, timeline, polling).
- `/profile`.

**Definition of Done**
- [ ] Perubahan unit/game/tarif oleh admin langsung tercermin di floor plan & landing (≤ 10 detik).
- [ ] Filter game terinstal, tipe konsol, dan kategori ruangan bekerja dan tersimpan di URL.
- [ ] Unit `MAINTENANCE` tampil benar dan tombol booking disabled; toggle maintenance ditolak saat ada sesi aktif.
- [ ] Payload publik terverifikasi bebas PII.
- [ ] Tampilan berfungsi di 360 px (publik) dan 1280 px (admin) — tanpa menuntut gaya visual final.

### Fase 3 — Booking Engine, Midtrans Snap & Saldo Paket Jam

**Cakupan**
- `domain/pricing.ts` + unit test; `assertUnitFree` (§5.5) + helper `getMaxSafeDuration`, `findAlternativeUnits`.
- `/booking/new` (Delayed Login prefill, slot picker, durasi, add-on, quote server, metode bayar).
- Integrasi Midtrans Snap (create transaction, Snap.js), `POST /api/webhooks/midtrans` (SHA-512, idempoten, pemetaan status), `syncPaymentStatus`, `simulatePaymentSuccess`, hold expiration 3 lapis + cron endpoint.
- TimeLedger service, `/packages` (beli paket + ledger), pembayaran booking dengan saldo.
- `/dashboard` (booking terdekat, saldo), `/bookings`, `/bookings/:id` (Digital Pass + QR), pembatalan mandiri + refund saldo / `REFUND_DUE`.

**Definition of Done**
- [ ] NFR-CON-02 (20 booking paralel → 1 sukses) dan NFR-CON-05 (webhook duplikat) lulus di DB test.
- [ ] Webhook dengan signature salah → 403 tanpa perubahan DB; duplikat → 200 tanpa efek ganda.
- [ ] Alur demo lokal lengkap tanpa tunnel: booking → simulator → `CONFIRMED` → QR tampil; alur sandbox nyata via Snap + "Cek Status" berfungsi bila kunci sandbox diisi.
- [ ] Hold 15 menit melepas slot otomatis (diuji dengan memajukan `expiresAt`); settlement terlambat menghasilkan `CONFIRMED` atau `REFUND_DUE` sesuai EC-BKG-02.
- [ ] Pembatalan dalam/luar cutoff berperilaku sesuai BR-CXL; ledger tidak bisa di-UPDATE/DELETE.
- [ ] Unit test pricing mencakup semua kasus §5.8.

### Fase 4 — Operasional Kasir: Session Board, F&B, Checkout & Shift

**Cakupan**
- `/operator/shift` (buka/tutup, variance) + guard `SHIFT_NOT_OPEN`.
- `/operator` board + `GET /api/operator/board`: check-in, walk-in (max safe duration), smart extend + saran pindah unit, transfer unit, open-tab F&B, stik ekstra, konfirmasi pesanan mandiri, void item, counter sale, checkout + controller handover guard + denda.
- Pesan F&B mandiri pelanggan (dashboard/pass).
- `/operator/bookings` (antrean hari ini, grace period, `NO_SHOW`).
- `/operator/receipt/:id` (58/80 mm, sesi & counter).
- Struk digital pelanggan di `/bookings/:id`.

**Definition of Done**
- [ ] NFR-CON-04 (stok paralel) dan NFR-CON-06 (walk-in vs online) lulus.
- [ ] Extend yang bentrok ditolak dan menampilkan alternatif; transfer 1-klik berhasil dan unit asal langsung `AVAILABLE`.
- [ ] Checkout tidak bisa dilakukan tanpa checklist stik atau dengan pesanan pending; tagihan = rumus §5.8 (diuji integrasi dengan skenario DP + extend + overtime + F&B + denda).
- [ ] Tutup shift menghitung `expectedCash`, `variance`, `nonCashTotal` dengan benar pada data uji; shift `CLOSED` tidak dapat diubah.
- [ ] Struk tercetak rapi pada print preview 58 mm dan 80 mm.
- [ ] Semua aksi board berjalan via drawer/modal tanpa pindah halaman pada tablet 768 px.

### Fase 5 — Mini-Tournament, Analytics, Laporan & Hardening

**Cakupan**
- `/admin/tournaments`: CRUD, publikasi dengan unit blocking via overlap engine, generate bracket (§5.10), koreksi skor, pembatalan turnamen.
- Registrasi pelanggan (gratis / Midtrans / saldo) dengan kuota atomik, pembatalan sebelum generate.
- `/tournaments`, `/tournaments/:id` (bracket tree + polling), `/operator/tournaments` (skor, WO, jadwal match), kartu turnamen di dashboard.
- `/admin` analytics (KPI + Recharts Peak Hours & Sewa vs F&B, tabel okupansi), `/admin/reports` (shift, transaksi, refund, audit log, operator, ekspor CSV aman).
- Seeder lengkap §9.8; README berisi setup, akun demo, skrip demo per role; security headers; review NFR.

**Definition of Done**
- [ ] Unit test generator bracket untuk semua n valid (2–16) & kapasitas 4/8/16: jumlah match benar, BYE seimbang, tidak ada match dua slot kosong, penerima BYE otomatis maju.
- [ ] NFR-CON-03 (registrasi paralel slot terakhir) lulus; turnamen yang dipublikasikan memblokir booking reguler pada unit & rentang terkait, dan melepasnya setelah `COMPLETED`/`CANCELLED`.
- [ ] Alur turnamen penuh (6 peserta / 8 slot → BYE → skor + WO → Final → juara 1 & 2) berhasil end-to-end; koreksi skor terkunci bila match berikutnya sudah selesai.
- [ ] KPI & grafik cocok dengan perhitungan SQL manual pada data seeder; alert variance & `REFUND_DUE` tampil.
- [ ] CSV ekspor lolos uji formula injection dan terbuka benar di spreadsheet.
- [ ] `npm run db:reset && npm run dev` menghasilkan demo siap pakai untuk ketiga role; seluruh test lulus; `tsc` & lint bersih.

---

## Lampiran A — Asumsi Default & Pertanyaan Terbuka

Asumsi berikut dipakai agar spesifikasi dapat dieksekusi. Mohon konfirmasi atau koreksi saat review:

| # | Asumsi | Alternatif yang mungkin |
|---|---|---|
| A1 | Jam operasional 10:00–24:00; hanya paket begadang (mulai 22:00) yang boleh melewati tengah malam hingga 06:00. | Lounge buka 24 jam / jam tutup berbeda per hari. |
| A2 | Jenis hari ditentukan dari jam mulai booking; libur nasional tidak dibedakan. | Tarif per segmen jam / kalender libur. |
| A3 | Granularitas slot 30 menit, minimum booking online 60 menit, walk-in 30 menit, booking maksimal H+7. | Granularitas 60 menit. |
| A4 | Saldo paket jam tidak kedaluwarsa dan berlaku di semua zona dengan pengali (VIP 2×). | Masa berlaku (mis. 90 hari) / paket khusus zona. |
| A5 | DP hangus saat no-show; refund pembatalan Midtrans diproses manual (`REFUND_DUE`). | Refund sebagai saldo jam / tidak ada refund. |
| A6 | Overtime: gratis ≤ 5 menit, lalu ditagih per blok 15 menit dengan tarif per jam zona. | Tarif overtime khusus. |
| A7 | Stik ekstra = add-on flat per sesi (bukan per jam), tidak dilacak sebagai stok. | Tarif per jam / stok stik fisik. |
| A8 | Satu laci kas → hanya satu shift `OPEN` pada satu waktu. | Shift paralel per kasir. |
| A9 | Pindah ke unit lebih murah tidak mengembalikan selisih. | Kredit selisih. |
| A10 | Ukuran bracket = pangkat dua terkecil ≥ jumlah peserta (≤ kapasitas), minimal 2 peserta. | Selalu memakai ukuran kapasitas penuh. |
| A11 | Peserta turnamen wajib akun `CUSTOMER`; satu akun = satu peserta. | Pendaftaran onsite oleh operator. |

---

## Lampiran B — Glosarium

| Istilah | Arti |
|---|---|
| Unit | Satu stasiun konsol (TV + konsol + stik) yang disewakan per waktu. |
| Zona | Kelompok tarif & ruangan: Regular PS4, Regular PS5, VIP Room. |
| Hold | Penguncian slot/kuota sementara berstatus `PENDING_PAYMENT` selama 15 menit. |
| Sesi | Booking yang sudah check-in (`ACTIVE`) hingga checkout (`COMPLETED`). |
| Walk-in | Pelanggan datang langsung tanpa booking online; sesi langsung `ACTIVE`. |
| Smart Extend | Penambahan durasi dengan pengecekan bentrok otomatis. |
| Unit Transfer | Pemindahan sesi/booking ke unit lain dalam satu aksi atomik. |
| Open Tab | Tagihan F&B/add-on yang menempel ke sesi aktif dan dibayar saat checkout. |
| Counter Sale | Penjualan F&B langsung di kasir untuk non-pemain. |
| Grace Period | Toleransi keterlambatan check-in sebelum boleh ditandai `NO_SHOW`. |
| TimeLedger | Buku besar menit saldo paket jam yang hanya bisa ditambah baris (append-only). |
| BYE | Peserta lolos otomatis ke babak berikutnya karena slot lawan kosong. |
| Walkover (WO) | Kemenangan karena lawan tidak hadir. |
| Variance | Selisih uang tunai fisik dengan uang tunai yang seharusnya ada di laci (`actualCash − expectedCash`). |
| Snapshot | Salinan harga/tarif/nama pada saat transaksi agar laporan historis tidak berubah. |
