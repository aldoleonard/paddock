# PadDock — Design System Specification

| Atribut | Nilai |
|---|---|
| Produk | **PadDock** — Console Gaming Lounge Booking, Live Floor-Plan, Session Billing & Mini-Tournament System |
| Versi Dokumen | 1.0 — Draft untuk Review |
| Tanggal | 2 Desember 2026 |
| Status | Menunggu persetujuan sebelum implementasi dimulai |
| Dokumen Acuan | `PRD.md` (single source of truth fungsional & rute) |
| Target Stack | Tailwind CSS + shadcn/ui + Lucide React + Recharts + `qrcode.react` |

**Konvensi dokumen**

- Dokumen ini adalah sumber kebenaran visual untuk seluruh 4 zona (`GUEST`, `CUSTOMER`, `OPERATOR`, `ADMIN`) dan seluruh komponen pada `PRD.md §8`.
- **WAJIB / DILARANG** bersifat mengikat saat implementasi dan review kode.
- Seluruh rasio kontras di §2 telah dihitung secara matematis mengikuti rumus luminansi relatif WCAG 2.2.

---

## Daftar Isi

1. [Design Philosophy & Aesthetic Direction](#1-design-philosophy--aesthetic-direction)
2. [Complete Color Token Matrix & CSS Variables (`globals.css`)](#2-complete-color-token-matrix--css-variables-globalscss)
3. [Typography Scale & Tabular Number Rules](#3-typography-scale--tabular-number-rules)
4. [Global `0px` Overrides for shadcn/ui Components](#4-global-0px-overrides-for-shadcnui-components)
5. [Domain-Specific Component Specifications](#5-domain-specific-component-specifications)
6. [Data Visualization (Recharts) & Navigation Guidelines](#6-data-visualization-recharts--navigation-guidelines)
7. [Loading, Empty & Error States](#7-loading-empty--error-states)
8. [Implementation Checklist & Guardrails](#8-implementation-checklist--guardrails)

---

## 1. Design Philosophy & Aesthetic Direction

### 1.1 Tema Utama: Dark Launcher + Tactical Sharp Geometry

PadDock menggabungkan estetika **Steam / Epic Games Store Dark Launcher** dengan disiplin **Tactical Sharp Geometry**:

- **Ruang gelap berenergi tenang:** Gaming lounge beroperasi di ruangan temaram hingga larut malam. Kanvas `#090A0D` dan permukaan `#12141A` meminimalkan silau di meja kasir sekaligus membuat indikator status unit, timer sesi, dan tombol aksi utama langsung terbaca dalam sekali lirik.
- **Presisi operasional, bukan dekorasi esport murahan:** Setiap elemen berfungsi sebagai instrumen — denah unit, timeline harian, timer hitung mundur, open-tab F&B, dan pohon bracket tampil seperti panel komando launcher modern yang rapi, padat informasi, dan bebas distraksi.
- **Satu bahasa untuk 4 peran, dua kepadatan:** Publik & Customer bernapas sedikit lebih lega (mobile-first, mudah dipindai satu tangan); Operator & Admin lebih padat (high-density command console, tap target minimal `44px` untuk tablet meja kasir). Keduanya berbagi token warna, tipografi, dan geometri `0px` yang identik.

### 1.2 Aturan Mutlak Corner Radius (`0px` Strict)

> [!IMPORTANT]
> **WAJIB `0px` (`rounded-none` / `--radius: 0px`) pada SELURUH elemen antarmuka tanpa terkecuali.**

Berlaku untuk: `Button`, `Card`, `Input`, `Select`, `Combobox`, `Textarea`, `Checkbox`, `Switch`, `Dialog`, `AlertDialog`, `Sheet`/`Drawer`, `DropdownMenu`, `Popover`, `Badge`, `Tabs`, `Tooltip`, `Progress`, `Table`, `Alert`, `Toast`, `Skeleton`, batang grafik Recharts (`radius={[0,0,0,0]}`), hingga indikator status kecil (gunakan kotak `w-2 h-2 rounded-none`, **bukan** lingkaran).

**DILARANG keras di seluruh codebase:**

- `rounded`, `rounded-xs`, `rounded-sm`, `rounded-md`, `rounded-lg`, `rounded-xl`, `rounded-2xl`, `rounded-full`
- `border-radius` selain `0` atau `0px` pada CSS kustom maupun inline SVG/chart (kecuali glyph ikon bawaan Lucide React).

### 1.3 Hierarki Kedalaman (Anti-AI-Slop)

Kedalaman antarmuka dibangun **murni** dari tiga mekanisme:

1. **Kontras permukaan gelap bertingkat (4 level):**
   - Level 0 (Recessed / Inset): `#0E1015` — input, header tabel, kotak QR/kode, slot tidak aktif.
   - Level 1 (Canvas): `#090A0D` — latar viewport utama.
   - Level 2 (Surface): `#12141A` — kartu unit, panel, sidebar, tabel.
   - Level 3 (Elevated): `#191C24` — hover kartu, modal, slide-over drawer, dropdown, tooltip.
2. **Border tipis tajam `1px solid`:** `#1F232E` (pemisah internal), `#262A36` (border default seluruh kartu & input), `#3A4052` (hover/focus aktif).
3. **Aksen status struktural `border-l-4` (`4px`):** strip vertikal tegas di sisi kiri kartu unit (`ConsoleBayCard`, `SessionUnitCard`), kartu pertandingan (`BracketMatchNode`), dan banner peringatan/alert.

### 1.4 Daftar Larangan Anti-AI-Slop

| Dilarang | Alasan | Pengganti Wajib |
|---|---|---|
| Drop-shadow tebal (`shadow-md`, `shadow-lg`, `shadow-xl`, `shadow-2xl`) | Merusak ketajaman tepi di atas latar Obsidian dan terasa templated | Permukaan `#191C24` + border `1px solid #3A4052` |
| Outer neon glow (`box-shadow: 0 0 20px ...`) | Melelahkan mata kasir pada shift 8 jam; tampak seperti template generik | Strip `border-l-4` solid + teks/ikon status kontras tinggi |
| Glassmorphism (`backdrop-blur`, permukaan semi-transparan buram) | Menurunkan keterbacaan angka timer dan harga di atas kartu lain | Permukaan solid `#191C24`; scrim modal `bg-[#090A0D]/80` tanpa blur |
| Gradasi pelangi / mesh gradient / gradient text | Kontras tidak stabil, memecah fokus operasional | Warna solid per token; latar datar `#090A0D` / `#12141A` |
| Sudut membulat (`rounded-*` selain `rounded-none`) | Melanggar identitas Tactical Sharp Geometry | `--radius: 0px` / `rounded-none` di semua komponen |
| Status hanya dibedakan oleh warna | Melanggar `PRD NFR-A11Y-01` & pengguna buta warna | Wajib kombinasi: warna + ikon Lucide + label teks uppercase |
| Animasi dekoratif berlebihan (`animate-bounce`, `animate-ping` permanen di banyak kartu) | Mengganggu konsentrasi kasir & menurunkan performa | Transisi instan `120ms ease-out` pada hover/focus; `animate-pulse` hanya untuk skeleton |

---

## 2. Complete Color Token Matrix & CSS Variables (`globals.css`)

### 2.1 Matriks Token Warna

#### A. Dark Surfaces

| Token | HEX | Peran & Penggunaan |
|---|---|---|
| `--bg-canvas` | `#090A0D` | Obsidian Black — latar viewport utama (`body`), dasar halaman |
| `--bg-surface` | `#12141A` | Charcoal Slate — kartu, blok unit floor plan, panel, sidebar, baris tabel |
| `--bg-elevated` | `#191C24` | Gunmetal — state hover kartu/baris, modal/dialog, slide-over drawer, dropdown, tooltip, skeleton |
| `--bg-inset` | `#0E1015` | Deep Recessed — input form, textarea, kotak kode `PADD-XXXX`, header tabel, topbar/sidebar rail |

#### B. Borders & Dividers

| Token | HEX | Peran & Penggunaan |
|---|---|---|
| `--border-subtle` | `#1F232E` | Divider internal antar baris tabel, pemisah slot `TOP`/`BOTTOM` match, garis grid grafik |
| `--border-default` | `#262A36` | Border standar `1px solid` pada semua kartu, panel, input, badge netral, tombol sekunder |
| `--border-strong` | `#3A4052` | Border aktif pada hover kartu/input, fokus non-primer, tepi modal/drawer/tooltip |

#### C. Typography Colors

| Token | HEX | Peran & Penggunaan |
|---|---|---|
| `--text-primary` | `#F3F4F6` | Judul, data utama, harga, timer aktif, isi tabel |
| `--text-secondary` | `#9CA3AF` | Label form, metadata unit, subjudul, keterangan waktu, helper text |
| `--text-muted` | `#6B7280` | **Hanya** placeholder input, label disabled, dan teks non-esensial (lihat catatan WCAG §2.3) |

#### D. Brand & Domain Accents

| Token | HEX | Foreground Wajib | Peran & Penggunaan |
|---|---|---|---|
| `--primary` | `#F5B800` | `#090A0D` (bold) | Tactical Gold — CTA utama (Booking, Checkout, Sahkan Skor, Konfirmasi), active nav indicator, selected time range, sesi aktif |
| `--primary-hover` | `#FFD026` | `#090A0D` (bold) | State hover untuk tombol & elemen `--primary` |
| `--accent-tournament` | `#8B5CF6` | `#FFFFFF` (semibold/bold) | Electric Ultraviolet — modul Mini-Tournament, jalur pemenang bracket, blok turnamen di timeline, tag kategori **VIP Room** |
| `--accent-tournament-hover` | `#7C3AED` | `#FFFFFF` (semibold/bold) | State hover untuk tombol/aksi solid modul turnamen (menaikkan kontras ke 5.70:1) |
| `--accent-tournament-text` | `#A78BFA` | di atas `#12141A` / `#191C24` | Teks/ikon aksen turnamen & VIP di atas permukaan gelap (kontras 6.76:1) |

#### E. Semantic Operational States (Indikator / Badge / Border Saja — Bukan Background Penuh)

| State | Token | HEX | Tint Permukaan Badge (`12%`–`15%`) | Dipakai Untuk |
|---|---|---|---|---|
| `AVAILABLE` | `--status-available` | `#38B764` | `rgba(56, 183, 100, 0.14)` | Unit kosong / siap main, booking `CONFIRMED`, pembayaran `SETTLED`, ledger `PURCHASE`/`REFUND` |
| `IN_SESSION` | `--status-in-session` | `#F5B800` | `rgba(245, 184, 0, 0.14)` | Unit sedang main (`ACTIVE`), timer sesi aktif, match `READY` |
| `BOOKED_SOON` / `EXPIRING` | `--status-warning` | `#F97316` | `rgba(249, 115, 22, 0.14)` | Booking/turnamen `< 60 menit`, sisa sesi `< 10 menit`, `PENDING_PAYMENT`, F&B `PENDING_DELIVERY`, stok menipis (`≤ 5`), `WO` badge, melewati grace period |
| `OVERTIME` / `MAINTENANCE` / `CRITICAL` | `--status-critical` | `#F43F5E` | `rgba(244, 63, 94, 0.14)` | Sesi `OVERTIME`, unit `MAINTENANCE`, `NO_SHOW`, `CANCELLED`, `EXPIRED`, `FAILED`, `REFUND_DUE`, stok habis (`0`), `variance ≠ 0`, aksi destruktif |

> [!CAUTION]
> Warna semantik (`#38B764`, `#F5B800`, `#F97316`, `#F43F5E`) **TIDAK BOLEH** dijadikan warna latar penuh kartu unit atau panel halaman. Gunakan hanya untuk `border-l-4`, titik kotak `8×8px`, teks/ikon status, border `1px`, dan tint latar badge maksimal `14%` opacity.

### 2.2 Verifikasi Kontras WCAG 2.2

| Pasangan (Foreground / Background) | Rasio | Status | Aturan Pemakaian |
|---|---:|---|---|
| `#F3F4F6` / `#090A0D` (`text-primary` on canvas) | **17.99 : 1** | AAA | Bebas untuk semua ukuran teks |
| `#F3F4F6` / `#12141A` (`text-primary` on surface) | **16.73 : 1** | AAA | Bebas untuk semua ukuran teks |
| `#F3F4F6` / `#191C24` (`text-primary` on elevated) | **15.48 : 1** | AAA | Bebas untuk semua ukuran teks |
| `#090A0D` / `#F5B800` (teks on `--primary`) | **11.07 : 1** | AAA | Wajib bold; CTA utama & slot terpilih |
| `#090A0D` / `#FFD026` (teks on `--primary-hover`) | **13.48 : 1** | AAA | State hover CTA utama |
| `#9CA3AF` / `#12141A` (`text-secondary` on surface) | **7.25 : 1** | AAA | Label form, metadata, helper text |
| `#9CA3AF` / `#191C24` (`text-secondary` on elevated) | **6.71 : 1** | AA | Label & metadata di modal/drawer |
| `#38B764` / `#12141A` (`AVAILABLE` on surface) | **7.26 : 1** | AAA | Teks badge & ikon status tersedia |
| `#F5B800` / `#12141A` (`IN_SESSION` on surface) | **10.29 : 1** | AAA | Timer aktif, angka sorotan |
| `#F97316` / `#12141A` (`BOOKED_SOON`/`EXPIRING`) | **6.57 : 1** | AA | Teks peringatan & pending delivery |
| `#F43F5E` / `#12141A` (`OVERTIME`/`CRITICAL`) | **5.01 : 1** | AA | Teks overtime, error validasi, variance |
| `#A78BFA` / `#12141A` (teks aksen turnamen) | **6.76 : 1** | AA | Teks turnamen/VIP di atas permukaan gelap |
| `#FFFFFF` / `#8B5CF6` (solid badge VIP/Turnamen) | **4.23 : 1** | AA-Large/UI | Wajib bold/semibold; hindari teks paragraf panjang di atas `#8B5CF6` solid |
| `#090A0D` / `#F43F5E` (tombol destruktif solid) | **5.39 : 1** | AA | Gunakan `#090A0D` bold (bukan putih 3.67:1) untuk tombol destruktif solid, atau gunakan varian tinted `#F43F5E` di atas `#12141A` |
| `#6B7280` / `#12141A` (`text-muted` on surface) | **3.81 : 1** | Non-text / Disabled | **WAJIB** hanya untuk placeholder, elemen disabled, dan label dekoratif; dilarang untuk label form, error, atau data wajib baca |

### 2.3 `src/app/globals.css` Siap Pakai (Tailwind CSS v4 + shadcn/ui)

```css
@import "tailwindcss";

:root {
  /* ── PadDock Core Surfaces ── */
  --bg-canvas: #090A0D;
  --bg-surface: #12141A;
  --bg-elevated: #191C24;
  --bg-inset: #0E1015;

  /* ── Borders & Dividers ── */
  --border-subtle: #1F232E;
  --border-default: #262A36;
  --border-strong: #3A4052;

  /* ── Typography ── */
  --text-primary: #F3F4F6;
  --text-secondary: #9CA3AF;
  --text-muted: #6B7280;

  /* ── Brand & Domain Accents ── */
  --brand-primary: #F5B800;
  --brand-primary-hover: #FFD026;
  --brand-primary-fg: #090A0D;
  --accent-tournament: #8B5CF6;
  --accent-tournament-hover: #7C3AED;
  --accent-tournament-fg: #FFFFFF;
  --accent-tournament-text: #A78BFA;

  /* ── Semantic Operational States ── */
  --status-available: #38B764;
  --status-available-tint: rgba(56, 183, 100, 0.14);
  --status-in-session: #F5B800;
  --status-in-session-tint: rgba(245, 184, 0, 0.14);
  --status-warning: #F97316;
  --status-warning-tint: rgba(249, 115, 22, 0.14);
  --status-critical: #F43F5E;
  --status-critical-tint: rgba(244, 63, 94, 0.14);
  --status-tournament-tint: rgba(139, 92, 246, 0.16);

  /* ── shadcn/ui Token Mapping (Dark-Only System) ── */
  --background: #090A0D;
  --foreground: #F3F4F6;
  --card: #12141A;
  --card-foreground: #F3F4F6;
  --popover: #191C24;
  --popover-foreground: #F3F4F6;
  --primary: #F5B800;
  --primary-foreground: #090A0D;
  --secondary: #191C24;
  --secondary-foreground: #F3F4F6;
  --muted: #0E1015;
  --muted-foreground: #9CA3AF;
  --accent: #191C24;
  --accent-foreground: #F3F4F6;
  --destructive: #F43F5E;
  --destructive-foreground: #090A0D;
  --border: #262A36;
  --input: #262A36;
  --ring: #F5B800;

  /* ── Strict 0px Geometry ── */
  --radius: 0px;

  /* ── Recharts Series Tokens ── */
  --chart-1: #F5B800; /* Sewa Unit / Peak Hours */
  --chart-2: #8B5CF6; /* Penjualan F&B */
  --chart-3: #38B764; /* Paket Deposit Jam */
  --chart-4: #F97316; /* Registrasi Turnamen */
  --chart-5: #F43F5E; /* No-Show / Variance */

  /* ── Sidebar Tokens (Operator & Admin) ── */
  --sidebar: #0E1015;
  --sidebar-foreground: #F3F4F6;
  --sidebar-primary: #F5B800;
  --sidebar-primary-foreground: #090A0D;
  --sidebar-accent: #191C24;
  --sidebar-accent-foreground: #F3F4F6;
  --sidebar-border: #262A36;
  --sidebar-ring: #F5B800;
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-canvas: var(--bg-canvas);
  --color-surface: var(--bg-surface);
  --color-elevated: var(--bg-elevated);
  --color-inset: var(--bg-inset);
  --color-border-subtle: var(--border-subtle);
  --color-border-default: var(--border-default);
  --color-border-strong: var(--border-strong);
  --color-text-primary: var(--text-primary);
  --color-text-secondary: var(--text-secondary);
  --color-text-muted: var(--text-muted);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-hover: var(--brand-primary-hover);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-tournament: var(--accent-tournament);
  --color-tournament-hover: var(--accent-tournament-hover);
  --color-tournament-foreground: var(--accent-tournament-fg);
  --color-tournament-text: var(--accent-tournament-text);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-status-available: var(--status-available);
  --color-status-in-session: var(--status-in-session);
  --color-status-warning: var(--status-warning);
  --color-status-critical: var(--status-critical);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);

  --font-display: var(--font-chakra-petch), "Space Grotesk", sans-serif;
  --font-sans: var(--font-inter), system-ui, sans-serif;
  --font-mono: var(--font-jetbrains-mono), ui-monospace, monospace;

  /* Kunci seluruh skala radius ke 0px */
  --radius-none: 0px;
  --radius-sm: 0px;
  --radius-md: 0px;
  --radius-lg: 0px;
  --radius-xl: 0px;
  --radius-2xl: 0px;
  --radius-full: 0px;
}

@layer base {
  html {
    color-scheme: dark;
    background-color: var(--bg-canvas);
    color: var(--text-primary);
  }
  body {
    background-color: var(--bg-canvas);
    color: var(--text-primary);
    font-family: var(--font-sans);
    -webkit-font-smoothing: antialiased;
  }
  * {
    border-color: var(--border-default);
  }
}

/* Pola arsir diagonal halus untuk slot terisi / terblokir */
.bg-hatch-blocked {
  background-color: #191C24;
  background-image: repeating-linear-gradient(
    -45deg,
    rgba(58, 64, 82, 0.35) 0px,
    rgba(58, 64, 82, 0.35) 2px,
    transparent 2px,
    transparent 8px
  );
}

.bg-hatch-tournament {
  background-color: #191C24;
  background-image: repeating-linear-gradient(
    -45deg,
    rgba(139, 92, 246, 0.28) 0px,
    rgba(139, 92, 246, 0.28) 2px,
    transparent 2px,
    transparent 8px
  );
}
```

> [!NOTE]
> Jika proyek memakai Tailwind CSS v3 alih-alih v4, pindahkan mapping `@theme inline` ke `tailwind.config.ts` (`theme.extend.colors`, `theme.extend.fontFamily`, dan `theme.borderRadius = { DEFAULT: "0px", none: "0px" }`). CSS variables `:root` tetap identik.

---

## 3. Typography Scale & Tabular Number Rules

### 3.1 Pasangan Font & Pemuatan (`next/font/google`)

| Peran | Font | Weight | Variabel CSS | Karakter & Alasan |
|---|---|---|---|---|
| Display / Heading | **Chakra Petch** | `600`, `700` | `--font-chakra-petch` | Sudut kotak tajam (chamfered/square geometry) menyatu dengan radius `0px`; fallback `"Space Grotesk", sans-serif` |
| Body / UI | **Inter** | `400`, `500`, `600` | `--font-inter` | Keterbacaan maksimal pada tabel, drawer form, dan deskripsi aturan |
| Monospace / Data | **JetBrains Mono** | `500`, `600`, `700` | `--font-jetbrains-mono` | Angka seragam `tabular-nums`, tanpa pergeseran horizontal saat countdown berdetak |

```ts
// Rencana konfigurasi di src/app/layout.tsx
import { Chakra_Petch, Inter, JetBrains_Mono } from "next/font/google";

const chakraPetch = Chakra_Petch({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-chakra-petch" });
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-inter" });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-jetbrains-mono" });
// Pasang `${chakraPetch.variable} ${inter.variable} ${jetbrainsMono.variable}` pada <html>
```

### 3.2 Skala Tipografi Lengkap

| Peran | Font | Ukuran (Mobile → Desktop) | Line-Height | Weight | Letter-Spacing | Contoh Penggunaan |
|---|---|---|---:|---:|---:|---|
| `Display / Hero` | Chakra Petch | `32px` → `44px` (`text-3xl md:text-[2.75rem]`) | `1.1` | `700` | `-0.02em` | Headline Landing Page (`/`), judul hero turnamen |
| `H1 / Page Title` | Chakra Petch | `24px` → `28px` (`text-2xl md:text-[1.75rem]`) | `1.2` | `700` | `-0.01em` | Judul halaman (`/floor-plan`, `/operator`, `/admin`) |
| `H2 / Section` | Chakra Petch | `18px` → `20px` (`text-lg md:text-xl`) | `1.25` | `700` | `0.01em` | Header zona ("REGULAR PS5", "VIP ROOM"), judul drawer |
| `H3 / Card Title` | Chakra Petch | `15px` → `16px` (`text-[15px] md:text-base`) | `1.3` | `600` | `0.02em` | Kode unit (`PS5-03`), judul kartu paket/turnamen |
| `Body Default` | Inter | `14px` (`text-sm`) | `1.5` | `400` / `500` | `0` | Form, deskripsi, nama pelanggan, item F&B |
| `Body Dense / Table` | Inter | `13px` (`text-[13px]`) | `1.4` | `400` / `500` | `0` | Sel `DataTable` operator/admin, rincian struk layar |
| `Caption / Label` | Inter | `12px` (`text-xs`) | `1.35` | `500` | `0.02em` | Label input, metadata unit, timestamp sekunder |
| `Overline / Section Tag` | Chakra Petch | `11px` (`text-[11px]`) | `1.2` | `700` | `0.1em` (uppercase) | Label kolom babak ("SEMIFINAL"), header grup filter |
| `Badge / Status` | Chakra Petch | `11px` (`text-[11px]`) | `1.0` | `700` | `0.08em` (uppercase) | `AVAILABLE`, `IN SESSION`, `VIP`, `BYE`, `WO` |
| `Timer — Board` | JetBrains Mono | `26px` → `28px` (`text-[26px] md:text-[28px]`) | `1.0` | `700` | `-0.02em` | Countdown sesi di `SessionUnitCard` (`/operator`) |
| `Timer — Hero / Pass` | JetBrains Mono | `32px` → `36px` (`text-3xl md:text-4xl`) | `1.0` | `700` | `-0.02em` | Countdown dashboard pelanggan, hold 15m, Digital Pass `PADD-XXXX` |
| `KPI Metric` | JetBrains Mono | `24px` → `28px` (`text-2xl md:text-[28px]`) | `1.1` | `700` | `-0.02em` | Angka KPI `/admin`, counter live landing |
| `Mono Data / Price` | JetBrains Mono | `13px` – `15px` | `1.3` | `500` / `600` | `0` | Harga (`Rp 25.000`), slot (`14:00–16:00`), variance, skor bracket |

### 3.3 Aturan Wajib `JetBrains Mono` + `tabular-nums`

Kelas utilitas `font-mono tabular-nums` **WAJIB** diterapkan pada semua elemen berikut tanpa pengecualian:

1. **Live Countdown Timer & Overtime:** `01:24:59`, `00:08:42`, `+00:12:05` (mencegah angka "bergetar" tiap detik).
2. **Slot Waktu & Rentang Jam:** `14:00–16:00`, `10:00`, `22:00–06:00 WIB`.
3. **Durasi & Saldo Paket Jam:** `7j 30m`, `+600 mnt`, `-120 mnt`, `15:00` (hold countdown).
4. **Kode Booking & Order ID:** `PADD-7KQ2`, `BKG-PADD-7KQ2-...`.
5. **Seluruh Nilai Uang (IDR):** `Rp 25.000`, `-Rp 37.500`, `+Rp 15.000` (rata kanan `text-right` di dalam tabel & breakdown tagihan).
6. **Selisih Shift Kasir (`variance`):** tanda eksplisit wajib (`+Rp 5.000`, `-Rp 10.000`, `Rp 0`).
7. **Papan Skor Turnamen & Kuota:** `3` vs `1`, `6/8 SLOT`, `#1` (seed).

---

## 4. Global `0px` Overrides for shadcn/ui Components

Setiap primitif shadcn/ui di `src/components/ui/*` WAJIB meng-override seluruh kelas `rounded-*` menjadi `rounded-none`, menghapus `shadow-*`, dan menggunakan token PadDock.

### 4.1 `Button`

- **Base:** `inline-flex items-center justify-center gap-2 rounded-none font-display font-semibold uppercase tracking-[0.04em] transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5B800] disabled:pointer-events-none disabled:opacity-45 cursor-pointer`
- **Ukuran:**
  - `sm`: `h-9 px-3 text-xs` (aksi tabel sekunder desktop)
  - `default`: `h-10 px-4 text-[13px]` (Publik/Customer/Admin)
  - `lg` / **Operator Default**: `h-11 min-h-[44px] px-5 text-sm` (wajib untuk semua aksi kasir & mobile primary CTA)
  - `icon`: `h-10 w-10` (di layar Operator wajib `h-11 w-11 min-w-[44px] min-h-[44px]`)

| Varian | Default | Hover | Active | Penggunaan |
|---|---|---|---|---|
| `primary` | `bg-[#F5B800] text-[#090A0D] font-bold border border-[#F5B800]` | `hover:bg-[#FFD026] hover:border-[#FFD026]` | `active:bg-[#D9A300]` | CTA utama: Booking, Checkout, Sahkan Skor, Konfirmasi |
| `secondary` | `bg-[#191C24] text-[#F3F4F6] border border-[#262A36]` | `hover:bg-[#222632] hover:border-[#3A4052]` | `active:bg-[#12141A]` | Aksi sekunder: Cek Status, Pindah Unit, Batalkan |
| `outline` | `bg-transparent text-[#F3F4F6] border border-[#3A4052]` | `hover:bg-[#191C24] hover:border-[#F5B800] hover:text-[#F5B800]` | `active:bg-[#12141A]` | Filter, tombol ekspor, tautan sekunder |
| `ghost` | `bg-transparent text-[#9CA3AF] border border-transparent` | `hover:bg-[#191C24] hover:text-[#F3F4F6]` | `active:bg-[#0E1015]` | Ikon tutup drawer, aksi ringan di header |
| `tournament` | `bg-[#8B5CF6] text-[#FFFFFF] font-bold border border-[#8B5CF6]` | `hover:bg-[#7C3AED] hover:border-[#7C3AED]` | `active:bg-[#6D28D9]` | Daftar Turnamen, Generate Bracket |
| `destructive` | `bg-[#F43F5E]/15 text-[#F43F5E] border border-[#F43F5E]` | `hover:bg-[#F43F5E] hover:text-[#090A0D]` | `active:bg-[#E11D48] active:text-[#090A0D]` | No-Show, Void Item, Batalkan Turnamen, Nonaktifkan |

### 4.2 `Card`

- **Base:** `rounded-none bg-[#12141A] border border-[#262A36] text-[#F3F4F6]` (tanpa `shadow-*`).
- **Interactive Card (hoverable):** tambah `transition-colors duration-100 hover:bg-[#191C24] hover:border-[#3A4052] focus-visible:outline-2 focus-visible:outline-[#F5B800]`.
- **Status-Striped Card:** tambah `border-l-4` dengan warna semantik (`border-l-[#38B764]`, `border-l-[#F5B800]`, `border-l-[#F97316]`, `border-l-[#F43F5E]`, `border-l-[#8B5CF6]`).
- **Sub-bagian:** `CardHeader` dipisah dari `CardContent` oleh `border-b border-[#1F232E]` bila berisi metadata padat; `CardFooter` dipisah oleh `border-t border-[#1F232E]`.

### 4.3 `Input` & `Textarea`

- **Base:** `w-full rounded-none bg-[#0E1015] border border-[#262A36] text-[#F3F4F6] text-sm px-3 h-10 placeholder:text-[#6B7280] transition-colors duration-100` (di form Operator: `h-11`).
- **Hover:** `hover:border-[#3A4052]`.
- **Focus:** `focus-visible:outline-none focus-visible:border-[#F5B800] focus-visible:ring-1 focus-visible:ring-[#F5B800]`.
- **Invalid (`aria-invalid="true"`):** `border-[#F43F5E] focus-visible:border-[#F43F5E] focus-visible:ring-[#F43F5E]`. Pesan error di bawahnya: `text-xs text-[#F43F5E] mt-1`.
- **Disabled / Read-only:** `bg-[#090A0D] border-[#1F232E] text-[#6B7280] cursor-not-allowed`.
- **Input angka / uang / kode booking:** tambahkan `font-mono tabular-nums`.

### 4.4 `Select` & `Combobox`

- **Trigger:** identik dengan `Input` (`rounded-none bg-[#0E1015] border-[#262A36] h-10`), ikon chevron `text-[#9CA3AF]`.
- **Content / Popover:** `rounded-none bg-[#191C24] border border-[#3A4052] p-1` (tanpa shadow & blur).
- **Item:** `rounded-none px-3 py-2 text-sm text-[#F3F4F6] focus:bg-[#262A36] data-[state=checked]:text-[#F5B800] data-[state=checked]:font-medium`.

### 4.5 `Badge`

- **Base:** `inline-flex items-center gap-1.5 rounded-none px-2 py-1 font-display text-[11px] font-bold uppercase tracking-[0.08em] leading-none border`
- **Varian:**
  - `available`: `bg-[#38B764]/15 text-[#38B764] border-[#38B764]/40`
  - `in-session`: `bg-[#F5B800]/15 text-[#F5B800] border-[#F5B800]/40`
  - `warning`: `bg-[#F97316]/15 text-[#F97316] border-[#F97316]/40`
  - `critical`: `bg-[#F43F5E]/15 text-[#F43F5E] border-[#F43F5E]/40`
  - `tournament` / `vip`: `bg-[#8B5CF6] text-[#FFFFFF] border-[#8B5CF6]` (solid sesuai §2.1) atau varian halus `bg-[#8B5CF6]/15 text-[#A78BFA] border-[#8B5CF6]/40` untuk metadata sekunder
  - `neutral`: `bg-[#0E1015] text-[#9CA3AF] border-[#262A36]` (tipe konsol `PS4`/`PS5`, `BYE`)

### 4.6 `Dialog` & `AlertDialog`

- **Overlay:** `fixed inset-0 bg-[#090A0D]/80` (**tanpa** `backdrop-blur`).
- **Content:** `rounded-none bg-[#191C24] border border-[#3A4052] p-0` dengan `border-t-2 border-t-[#F5B800]` (atau `border-t-[#F43F5E]` untuk `AlertDialog` destruktif).
- **Struktur internal:** Header (`px-5 py-4 border-b border-[#262A36] bg-[#12141A]`), Body (`p-5`), Footer (`px-5 py-3.5 border-t border-[#262A36] bg-[#12141A] flex justify-end gap-2`).

### 4.7 `Sheet` / `Drawer`

- **Desktop / Tablet (`≥ 768px`):** slide-over dari sisi kanan (`w-full max-w-[520px]`), `rounded-none bg-[#191C24] border-l border-[#3A4052]`.
- **Mobile (`< 768px`):** slide-over dari bawah (`max-h-[90dvh]`), `rounded-none bg-[#191C24] border-t-2 border-t-[#F5B800] border-[#3A4052]`.
- **Tata letak 3 bagian wajib:** sticky header (`bg-[#12141A] border-b border-[#262A36]`), body scrollable (`overflow-y-auto`), sticky footer (`bg-[#12141A] border-t border-[#262A36]`) agar tombol aksi selalu terjangkau.

### 4.8 `Tabs`

- **TabsList:** `rounded-none bg-[#0E1015] border-b border-[#262A36] p-0 gap-0 inline-flex`.
- **TabsTrigger:** `rounded-none px-4 h-10 font-display text-xs font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] border-b-2 border-transparent hover:text-[#F3F4F6] data-[state=active]:text-[#F5B800] data-[state=active]:border-[#F5B800] data-[state=active]:bg-[#12141A]`.

### 4.9 `Progress`

- **Track:** `h-2 w-full rounded-none bg-[#0E1015] border border-[#1F232E] overflow-hidden`.
- **Indicator:** `h-full rounded-none bg-[#F5B800] transition-[width] duration-200` (berubah ke `#F97316` untuk peringatan kuota/waktu, `#F43F5E` untuk overtime/penuh, `#8B5CF6` untuk kuota turnamen).

### 4.10 `Table` (`DataTable`)

- **Container:** `rounded-none border border-[#262A36] bg-[#12141A] overflow-x-auto`.
- **Header (`thead`):** `bg-[#0E1015] border-b border-[#262A36]`. Sel `th`: `font-display text-[11px] font-bold uppercase tracking-[0.08em] text-[#9CA3AF] h-10 px-3 text-left`.
- **Row (`tr`):** `border-b border-[#1F232E] last:border-b-0 hover:bg-[#191C24] transition-colors duration-75`.
- **Sel (`td`):** `px-3 py-2.5 text-[13px] text-[#F3F4F6] align-middle`. Kolom angka/harga/durasi/variance: `font-mono tabular-nums text-right`.
- **Baris highlight anomali** (variance ≠ 0, melewati grace period): `border-l-4 border-l-[#F43F5E] bg-[#F43F5E]/5`.

### 4.11 Primitif Tambahan (`Checkbox`, `Switch`, `Tooltip`, `Alert`, `Toast`)

| Komponen | Spesifikasi `0px` |
|---|---|
| `Checkbox` | `h-5 w-5 rounded-none border border-[#3A4052] bg-[#0E1015] data-[state=checked]:bg-[#F5B800] data-[state=checked]:border-[#F5B800] data-[state=checked]:text-[#090A0D]` |
| `Switch` | Track `w-11 h-6 rounded-none bg-[#0E1015] border border-[#3A4052] data-[state=checked]:bg-[#F5B800] data-[state=checked]:border-[#F5B800]`; Thumb kotak `w-4 h-4 rounded-none bg-[#F3F4F6] data-[state=checked]:bg-[#090A0D]` |
| `Tooltip` | `rounded-none bg-[#191C24] border border-[#3A4052] text-[#F3F4F6] text-xs px-2.5 py-1.5` (tanpa shadow) |
| `Alert` | `rounded-none bg-[#12141A] border border-[#262A36] border-l-4 p-4` (warna `border-l-*` mengikuti tingkat: info `#3A4052`, warning `#F97316`, critical `#F43F5E`, success `#38B764`, tournament `#8B5CF6`) |
| `Toast` (Sonner) | `rounded-none bg-[#191C24] border border-[#3A4052] border-l-4 text-[#F3F4F6] text-sm` — posisi `bottom-right` (desktop) / `top-center` (mobile), durasi 4 detik |

---

## 5. Domain-Specific Component Specifications

### 5.1 Interactive Floor Plan (`/floor-plan`) & `ConsoleBayCard`

#### Tata Letak Zona
- Denah dikelompokkan dalam 3 `ZoneSection` berurutan sesuai `Zone.sortOrder`: **Regular PS4** (`REG_PS4`), **Regular PS5** (`REG_PS5`), dan **VIP Room** (`VIP`).
- Header tiap zona (`bg-[#0E1015] border border-[#262A36] px-4 py-2.5 flex items-center justify-between`): nama zona dalam `Chakra Petch` uppercase + badge `VIP` solid `#8B5CF6` khusus zona VIP + ringkasan ketersediaan monospace (`3/6 TERSEDIA`) + tarif hari ini (`Rp 12.000/jam`).
- Grid unit mengikuti `gridRow`/`gridCol` pada desktop (`>= 1024px`) dengan gap `12px`; pada layar sempit (`< 768px`), beralih ke grid 2 kolom responsif (atau toggle horizontal map scroll bila ruangan lebar) agar setiap kartu tetap terbaca di `360px`.
- **Filter tidak cocok (`matchesFilter = false`, menjawab `PRD FR-PUB-12`):** kartu tetap di posisinya pada denah spasial dengan `opacity-25 border-dashed pointer-events-none` agar orientasi fisik ruangan tidak rusak; ringkasan `"N unit cocok dari M"` selalu tampil di atas denah. Jika `0` unit cocok, tampilkan `EmptyState` dengan tombol "Reset Filter".

#### Anatomi `ConsoleBayCard`

```text
+========================================+
|█ PS5-03                 [PS5]  [VIP]*  |  <- border-l-4 sesuai status; badge VIP hanya di zona VIP
|█ ■ IN SESSION                          |  <- kotak 8x8px + ikon Lucide + teks status uppercase
|█ ------------------------------------- |  <- 1px solid #1F232E
|█ Selesai ±20:30      (atau Kosong s/d) |  <- JetBrains Mono tabular-nums
|█ [EA FC 25] [Tekken 8] [+6]            |  <- max 2 tag game + counter overflow
+========================================+
```

| Live Status | `border-l-4` | Ikon Lucide | Label Teks | Baris Waktu Kontekstual (`JetBrains Mono`) |
|---|---|---|---|---|
| `AVAILABLE` | `#38B764` | `CheckSquare` | `TERSEDIA` | `"Kosong hingga 19:00"` atau `"Kosong hingga tutup"` |
| `IN_SESSION` (sesi) | `#F5B800` | `Gamepad2` | `SEDANG MAIN` | `"Selesai ±20:30"` (atau `OVERTIME` `#F43F5E` jika `isOvertime = true`) |
| `IN_SESSION` (turnamen) | `#8B5CF6` | `Trophy` | `TURNAMEN` | `"Turnamen s/d 18:00"` |
| `BOOKED_SOON` | `#F97316` | `Clock` | `SEGERA DIBOOKING` | `"Mulai 19:00"` |
| `MAINTENANCE` | `#F43F5E` | `Wrench` | `MAINTENANCE` | `"Tidak beroperasi"` (surface tetap `#12141A`, pola diagonal halus tipis di header) |

- **Spesifikasi visual kartu:** `bg-[#12141A] border border-[#262A36] border-l-4 p-3.5 rounded-none text-left`. Hover (selain maintenance/filtered-out): `bg-[#191C24] border-[#3A4052]`.
- **Tag game terinstal:** `bg-[#0E1015] border border-[#1F232E] px-1.5 py-0.5 text-[11px] text-[#9CA3AF] truncate max-w-[110px]`. Jika filter game aktif, tag game yang cocok disorot `border-[#F5B800] text-[#F5B800]`.

#### `UnitDetailDrawer` & `UnitTimelineBar` (`10:00–24:00`)

- Dibuka sebagai `Sheet` kanan (`max-w-[480px]`) / bawah di mobile.
- **Header:** kode unit (`Chakra Petch` 20px), badge konsol + VIP, `UnitStatusBadge`.
- **Blok spesifikasi (`bg-[#0E1015] border border-[#262A36] grid grid-cols-3 divide-x divide-[#1F232E]`):** Layar (`displaySpec`), Kapasitas (`2 Pemain`), Stik (`2 Bawaan · +2 Ekstra`).
- **Tarif berlaku hari ini:** baris monospace `WEEKDAY` / `WEEKEND` + badge hari aktif.
- **`UnitTimelineBar` (`10:00–24:00`, diperpanjang hingga `06:00` jika ada paket begadang):**
  - Track horizontal `h-8 bg-[#0E1015] border border-[#262A36] relative`, dengan tick label setiap 2 jam di bawahnya (`10:00`, `12:00`, …, `24:00`) dalam `JetBrains Mono` `10px` `#9CA3AF`.
  - Segmen **Booking reguler:** `bg-hatch-blocked border-x border-[#3A4052]` (tanpa identitas pelanggan — `PRD EC-PUB-04`).
  - Segmen **Blok turnamen:** `bg-hatch-tournament border-x border-[#8B5CF6] border-t-2 border-t-[#8B5CF6]` dengan tooltip judul turnamen.
  - Penanda **Waktu sekarang (`serverNow`):** garis vertikal `w-[2px] bg-[#F5B800] top-0 bottom-0` + label kotak `NOW` kecil di atasnya.
  - Legenda 3 item di bawah timeline (`Tersedia`, `Terisi`, `Turnamen`).
- **Daftar game terinstal:** input pencarian (tampil jika `> 10` game) + grid 2 kolom daftar game dengan genre.
- **Sticky Footer:** tombol primary full-width `"BOOKING UNIT INI"` (`h-11`). Jika `MAINTENANCE`, tombol `disabled` disertai alasan eksplisit di atasnya.

---

### 5.2 Smart Time-Slot Picker & Booking Checkout (`/booking/new`)

#### Kotak Slot `0px` (`SlotPicker`)

- Grid slot 30 menit (`grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-1.5`), setiap sel `h-11 min-h-[44px] rounded-none font-mono tabular-nums text-[13px] font-semibold flex flex-col items-center justify-center relative`.

| State Slot | Surface & Border | Teks | Interaksi & Keterangan |
|---|---|---|---|
| **Available** | `bg-[#12141A] border border-[#262A36]` | `#F3F4F6` | Hover: `bg-[#191C24] border-[#F5B800]`; fokus: ring `#F5B800` |
| **Selected Start / Range** | `bg-[#F5B800] border border-[#F5B800]` | `#090A0D` bold | Kontras 11.07:1; slot awal & akhir menampilkan indikator panah kecil atau tag `MULAI` / `SELESAI` (`9px`) |
| **Booked** | `.bg-hatch-blocked border border-[#262A36]` | `#6B7280` | `disabled`, `cursor-not-allowed`, sub-label `TERISI` (`9px`) |
| **Tournament Blocked** | `.bg-hatch-tournament border border-[#8B5CF6]/50 border-l-2 border-l-[#8B5CF6]` | `#A78BFA` | `disabled`, `cursor-not-allowed`, sub-label `TURNAMEN` (`9px`) |
| **Disabled Overlap** (durasi terpilih akan menabrak) | `bg-[#0E1015] border border-dashed border-[#262A36]` | `#6B7280` `line-through` | `disabled`; tooltip/banner menjelaskan batas (`"Maks 2 jam — booking 21:00"`) |
| **Past Slot** (`< now`) | `bg-[#090A0D] border border-[#1F232E]` | `#6B7280` opacity-60 | `disabled`, `cursor-not-allowed` |

- **Legenda wajib** di atas grid (4 kotak sampel `12×12px` `0px`): Tersedia, Dipilih, Terisi, Turnamen.

#### `DurationSelector`, `PriceBreakdown`, & `QrPass`

- **`DurationSelector`:** kartu pilihan durasi (`1 Jam`, `1,5 Jam`, `2 Jam`, …) dan tab/blok **Paket Hemat** (`Paket 3 Jam`, `Paket Begadang` dengan tag jam mulai tetap `22:00`). Opsi yang menabrak jadwal berikutnya tampil `disabled` dengan baris alasan `text-[11px] text-[#F97316]` langsung di dalam kartu (bukan tersembunyi di tooltip saja).
- **`PriceBreakdown`:** panel `bg-[#0E1015] border border-[#262A36] p-4 space-y-2`; nama baris di kiri (`Inter` 13px `#9CA3AF`), nominal di kanan (`JetBrains Mono` `tabular-nums` `#F3F4F6`); garis pemisah `border-t border-[#262A36]`; baris Total `text-base font-bold text-[#F5B800]`.
- **`QrPass` (`/bookings/:id`):**
  - Bingkai luar `bg-[#0E1015] border border-[#262A36] border-t-4 border-t-[#F5B800] p-5`.
  - **Aturan kritis keterbacaan QR:** komponen `qrcode.react` WAJIB diletakkan di dalam kotak `0px` berwarna putih murni (`bg-[#FFFFFF] p-3 inline-block`) dengan modul hitam (`fgColor="#090A0D"`, `bgColor="#FFFFFF"`) agar kamera & scanner USB selalu membaca QR secara instan meski tema halaman gelap.
  - Kode `PADD-XXXX` di bawah QR dalam `JetBrains Mono` `32px` bold tracking `0.12em` `#F3F4F6` dengan tombol salin.

---

### 5.3 Operator Live Session Control Board & Action Drawers (`/operator`)

#### Ergonomi Layar Kasir

- **Target sentuh minimal `44×44px`** (`min-h-[44px]`) pada seluruh tombol aksi kartu, stepper kuantitas, checkbox handover, dan pilihan metode bayar (`PRD NFR-RESP`).
- **Zero page navigation:** seluruh aksi sesi dieksekusi di Drawer/Modal; board di belakangnya langsung ter-revalidate setelah aksi selesai.
- **Keyboard-wedge scanner ready:** kolom cari kode `PADD-XXXX` di `OperatorTopBar` mendukung pintasan `/` untuk fokus cepat dan langsung membuka `CheckInDrawer` saat scanner mengirim `Enter`.
- **Shift guard:** bila tidak ada shift `OPEN`, tampilkan banner penuh di atas board (`bg-[#F43F5E]/10 border border-[#F43F5E] border-l-4 border-l-[#F43F5E]`) dengan tombol `"BUKA SHIFT SEKARANG"` (`h-11`), dan seluruh tombol transaksional kartu berstatus `disabled`.

#### Anatomi `SessionUnitCard` (di `/operator`)

```text
+================================================+
|█ PS5-03 [VIP]      [■ IN SESSION]   [🔔 2 F&B] |  <- strip kiri 4px; badge F&B #F97316 jika pending > 0
|█ Dimas Pratama · PADD-7KQ2         (ONLINE)    |
|█                                               |
|█   00:08:42            [⚠ < 10 MENIT]          |  <- JetBrains Mono 28px bold; warna #F5B800 / #F97316 / #F43F5E
|█   19:00–21:00 · Stik: 2+1 · Tab: Rp 64.000    |  <- metadata tabular-nums
|█   Berikutnya: 21:00 (Rina)                    |  <- peringatan jadwal berikutnya
|█ --------------------------------------------- |
|█ [EXTEND]  [+F&B]  [PINDAH]     [CHECKOUT ->]  |  <- min-h-[44px]; CHECKOUT = primary #F5B800
+================================================+
```

| Kondisi Sesi | `border-l-4` | Warna Timer | Banner / Badge Tambahan |
|---|---|---|---|
| `AVAILABLE` | `#38B764` | — | Aksi utama kartu: `"QUICK WALK-IN"` (`h-11`) & info booking berikutnya |
| `ACTIVE` normal (`≥ 10 mnt`) | `#F5B800` | `#F5B800` | — |
| `ACTIVE` warning (`< 10 mnt`) | `#F97316` | `#F97316` | Badge `AlertTriangle` + `"SISA < 10 MENIT"` (`bg-[#F97316]/15 border-[#F97316]`) |
| `ACTIVE` `OVERTIME` (`> endAt`) | `#F43F5E` | `#F43F5E` | Badge `AlertOctagon` + `"OVERTIME +00:12:05"` + estimasi biaya overtime (`font-mono`) + subtle `bg-[#F43F5E]/5` |
| `PENDING_DELIVERY > 0` | (mengikuti sesi) | (mengikuti sesi) | Badge tombol klik-langsung `bg-[#F97316] text-[#090A0D] font-bold` (`Utensils` + `"2 ANTAR"`) membuka `DeliverOrderDialog` |
| `BOOKED_SOON` (belum check-in) | `#F97316` | Countdown menuju `startAt` | Aksi cepat `"CHECK-IN"` (atau `"NO-SHOW"` `#F43F5E` jika melewati grace period) |
| `MAINTENANCE` | `#F43F5E` | — | Kartu non-interaktif dengan label `"MAINTENANCE"` |

#### Spesifikasi 6 Action Drawers / Modals Operator

Semua drawer menggunakan `Sheet` kanan (`w-full max-w-[540px]`, sticky header + sticky footer):

1. **`CheckInDrawer`:**
   - Input kode besar (`h-12 font-mono text-lg uppercase tracking-widest`), kartu verifikasi booking (`bg-[#0E1015] border-[#262A36]`: nama, nomor WA tersamarkan, unit, rentang jam, status DP, sisa tagihan).
   - Bila unit masih dipakai sesi overtime (`PRD EC-CHK-01`), tampilkan alert `#F43F5E` dengan dua tombol langsung: `"Checkout Sesi Lama"` atau `"Pindah Unit Booking Ini"`.
   - Footer: `"KONFIRMASI CHECK-IN"` (`primary`, `h-11`).
2. **`WalkInDialog` / Drawer:**
   - Info unit terpilih + bar batas aman (`bg-[#0E1015] border-l-4 border-l-[#F5B800]`: `"Durasi maks aman: 1 jam 30 menit (booking online pukul 19:00)"`).
   - Input nama pelanggan, opsional tautkan akun pelanggan, `DurationSelector` (opsi di atas `maxSafeMinutes` disabled otomatis), `QuantityStepper` stik ekstra, preview tarif.
   - Footer: `"MULAI SESI WALK-IN"` (`primary`, `h-11`).
3. **`ExtendDialog` & `TransferUnitDialog`:**
   - Pilihan cepat tambahan durasi (`+30m`, `+60m`, `+90m`, `+120m` — tombol kotak `h-11 font-mono`) + preview biaya extend.
   - **Saat bentrok (`SLOT_CONFLICT`):** tampilkan panel peringatan `#F97316` dengan alasan konflik, lalu langsung tampilkan `TransferSuggestionList` di bawahnya — daftar kartu unit alternatif kosong (zona sama diberi label `ZONA SAMA`, diikuti zona lain dengan selisih harga `+Rp X` atau `Rp 0`), masing-masing memiliki tombol 1-klik `"PINDAH & EXTEND"` (`h-11`).
4. **`OpenTabSheet` (In-Session F&B Open Tab & Stik Ekstra):**
   - Header menunjukkan bahwa tab menempel ke unit & sesi aktif (`PS5-03 · Dimas Pratama · Tab berjalan: Rp 64.000`).
   - Dua seksi / tab dalam drawer:
     - **Tab "Tambah Menu & Stik":** filter kategori (`SEMUA`, `MAKANAN`, `MINUMAN`) + blok ringkas `"Tambah Stik Ekstra (+Rp 5.000/stik)"` dengan stepper batas sisa kuota + daftar `MenuItemPicker` (tampil stok monospace; stok `≤ 5` berlabel `#F97316`, stok `0` disabled `"HABIS"` `#F43F5E`).
     - **Tab "Daftar Tab Sesi":** kelompok `PENDING_DELIVERY` di paling atas (tombol `"ANTAR / KONFIRMASI"` `#F5B800`, `"UBAH QTY"`, `"BATALKAN"`) dan kelompok `DELIVERED` di bawahnya (tombol `"VOID"` destruktif yang meminta alasan wajib).
5. **`CounterSaleDialog` (Quick Counter Sale Non-Player):**
   - Modal lebar (`max-w-[780px]`) 2 kolom di desktop/tablet (stack di mobile): kiri = `MenuItemPicker` (`FOOD`/`DRINK` saja), kanan = keranjang + total besar (`JetBrains Mono` 24px) + pemilih metode bayar (`TUNAI` / `QRIS SIMULASI`) + `CashTenderInput` (shortcut nominal pas/50k/100k + kalkulasi kembalian live).
   - Footer: `"BAYAR & SIMPAN"` + checkbox `"Langsung cetak struk"`.
6. **`CheckoutDrawer` (Final Checkout + Controller Handover Guard):**
   - **Blok 1 — `PriceBreakdown` lengkap:** sewa awal, extend, overtime (ditandai `#F43F5E` bila > 0), penyesuaian pindah unit, add-on stik, F&B tab (`DELIVERED`), dikurangi `Sudah Terbayar (DP/Lunas)`. Jika masih ada `PENDING_DELIVERY`, tampilkan blocker alert `#F97316` dengan tombol langsung ke `OpenTabSheet`.
   - **Blok 2 — Controller Handover Guard (`bg-[#0E1015] border-2 border-[#F5B800] p-4`):**
     - Judul `Chakra Petch` uppercase: `"WAJIB: CHECKLIST PENGEMBALIAN STIK"` dengan ringkasan `N = X Bawaan + Y Ekstra`.
     - Pilihan radio/tab biner (`min-h-[44px]`): (a) Checkbox besar `"Semua N stik kembali lengkap & baik"` ATAU (b) `"Ada stik kurang / rusak"` → membuka input jumlah kembali, catatan wajib, dan nominal denda (`PENALTY`) yang langsung memperbarui total tagihan.
   - **Blok 3 — Payment Collector:** sisa tagihan `amountDue` (`JetBrains Mono` `28px` `#F5B800`), metode `TUNAI` (input uang diterima + kembalian live) atau `QRIS SIMULASI` (disembunyikan jika `amountDue = 0`).
   - **Sticky Footer:** `"SELESAI & CHECKOUT"` (`primary`, `h-12`, **disabled** hingga Handover Guard terpenuhi dan tidak ada pesanan pending).

---

### 5.4 Single-Elimination Bracket Tree (`/tournaments/:id`, `/operator/tournaments`, `/admin/tournaments`)

#### Aturan Geometri & Konektor `90°`

- **DILARANG** memakai garis lengkung Bezier (`curve`, `border-radius`). Seluruh garis penghubung antar babak WAJIB **garis ortogonal siku tajam `90°`** (SVG `<polyline>` / `<path>` dengan perintah `H` dan `V` saja, atau CSS pseudo-element border siku).
- **Ketebalan & warna konektor:**
  - Jalur belum selesai / kalah: `1px solid #262A36`.
  - Jalur pemenang (`COMPLETED` → `nextMatch`): `2px solid #8B5CF6` (Electric Ultraviolet).
  - Jalur menuju Juara 1 (Final selesai): `2px solid #F5B800` (Tactical Gold).
- **Layout kolom:** kontainer horizontal scrollable (`overflow-x-auto pb-4`) dengan kolom per babak (`Babak 1`, `Perempat Final`, `Semifinal`, `Final`), lebar kartu tetap `240px`, jarak antar kolom `48px` (tempat konektor ortogonal `24px` keluar → garis vertikal → `24px` masuk).

#### Anatomi `BracketMatchNode` (`240px`, `0px`)

```text
+======================================+
|█ M1 · PS5-01 · 14:00        [READY]  |  <- header 24px bg-[#0E1015], text-[10px] font-mono
|█-------------------------------------|
|█ #1  Dimas Pratama            |  3  |  <- TOP slot (h-9); pemenang: bg-[#8B5CF6]/15 + teks #F3F4F6 bold
|█------------------------------+-----|  <- 1px solid #1F232E
|█ #8  Raka Wijaya              |  1  |  <- BOTTOM slot (h-9); kalah: text-[#9CA3AF]
+======================================+
                                 ^^^^^
                    kotak skor w-10, border-l #1F232E,
                    JetBrains Mono bold center; pemenang #F5B800 / #A78BFA
```

| State Match | `border-l-4` | Detail Visual |
|---|---|---|
| `PENDING` | `#262A36` | Slot kosong bertuliskan `"Menunggu pemenang M1"` dalam `text-[#6B7280]` |
| `READY` | `#F5B800` | Header menampilkan badge `READY`; di `/operator/tournaments` seluruh kartu bisa diklik untuk buka form skor |
| `COMPLETED` (`NORMAL`) | `#8B5CF6` | Baris pemenang `bg-[#8B5CF6]/15`, kotak skor pemenang `bg-[#8B5CF6] text-[#FFFFFF]` (atau `#F5B800` / `#090A0D` pada match Final) |
| `COMPLETED` (`WALKOVER`) | `#F97316` | Badge `WO` (`bg-[#F97316]/15 text-[#F97316] border-[#F97316]/50`), kotak skor menampilkan `WO` / `-` |
| `BYE` | `#3A4052` | Slot lawan kosong berlatar `#0E1015` dengan teks `BYE` (`#6B7280`), badge `BYE` di header |
| **Sorotan Peserta Login (`PRD FR-TRG-06`)** | — | Baris milik user yang sedang login diberi `ring-1 ring-inset ring-[#F5B800]` + tag `ANDA` |

- **Meja Skor Operator (`/operator/tournaments`):** form input skor (`scoreA` vs `scoreB`, `h-12 w-16 font-mono text-2xl text-center`), validasi live melarang skor seri (`border-[#F43F5E]` + `"Skor tidak boleh seri pada Single Elimination"`), tombol `"SAHKAN SKOR"` (`primary`) dan tombol terpisah `"MENANGKAN LAWAN (WO)"` (`secondary` membuka konfirmasi pilihan peserta hadir).
- **Koreksi Admin (`/admin/tournaments`):** match `COMPLETED` (non-`BYE`) menampilkan tombol ikon `"Koreksi"` bila match berikutnya belum selesai; bila sudah terkunci (`CORRECTION_LOCKED`), tampilkan ikon `Lock` dengan tooltip `"Terkunci — babak berikutnya sudah selesai"`.

---

### 5.5 Thermal Receipt Print View (`/operator/receipt/:id`)

Struk thermal WAJIB mengesampingkan tema gelap saat dicetak agar bersih di printer kasir `58mm` dan `80mm`:

- **Tampilan layar (preview sebelum cetak):** kartu struk putih (`bg-[#FFFFFF] text-[#000000]`) dipusatkan di atas canvas gelap `#090A0D`, dengan toolbar `.no-print` di atasnya berisi pemilih lebar (`58mm` / `80mm`), tombol `"CETAK STRUK"` (`primary`), dan `"KEMBALI"`.
- **Aturan CSS `@media print`:**

```css
@media print {
  @page {
    size: 80mm auto; /* di-override ke 58mm auto saat data-width="58" */
    margin: 0;
  }
  html, body {
    background: #FFFFFF !important;
    color: #000000 !important;
    margin: 0 !important;
    padding: 0 !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .no-print {
    display: none !important;
  }
  .thermal-receipt {
    width: 100% !important;
    max-width: none !important;
    border: none !important;
    padding: 4mm 3mm !important;
    font-family: var(--font-mono), monospace !important;
    font-size: 11px !important;
    line-height: 1.35 !important;
    color: #000000 !important;
    background: #FFFFFF !important;
  }
}
```

- **Struktur konten struk (`JetBrains Mono`, `tabular-nums`):** header rata tengah (nama lounge bold 14px, alamat, telepon) → garis putus-putus `border-b border-dashed border-black` → blok meta (No Struk `PADD-XXXX` / Order ID, Tanggal WIB, Kasir, Unit & Durasi) → rincian baris 2 kolom (kiri deskripsi, kanan nominal rata kanan) memisahkan Sewa, Extend, Overtime, Add-On Stik, Item F&B, Denda → subtotal, potongan DP/terbayar → **TOTAL BAYAR** (bold 13px) → metode, uang diterima, kembalian → footer `"Terima kasih telah bermain di PadDock"`.

---

## 6. Data Visualization (Recharts) & Navigation Guidelines

### 6.1 Konfigurasi Grafik Recharts (`/admin`)

Seluruh grafik Recharts ditempatkan di dalam `Card` `0px` (`bg-[#12141A] border-[#262A36] p-5`) dengan header judul (`Chakra Petch` 16px) + kontrol filter di kanan (mis. `Semua / Weekday / Weekend` untuk Peak Hours).

| Elemen Recharts | Nilai Spesifikasi |
|---|---|
| `CartesianGrid` | `stroke="#1F232E"` `strokeDasharray="2 4"` `vertical={false}` |
| `XAxis` / `YAxis` | `stroke="#262A36"`, `tick={{ fill: "#9CA3AF", fontSize: 11, fontFamily: "var(--font-mono)" }}`, `tickLine={false}` |
| `Bar` corner radius | **WAJIB `radius={[0, 0, 0, 0]}`** (tajam `0px`) |
| `Tooltip` cursor | `fill="rgba(255, 255, 255, 0.04)"` (untuk bar), `stroke="#3A4052"` (untuk line) |
| Custom `Tooltip` container | `bg-[#191C24] border border-[#3A4052] rounded-none px-3 py-2 text-xs` (tanpa shadow); label `Chakra Petch` `#9CA3AF`, nilai `JetBrains Mono tabular-nums` `#F3F4F6` + kotak legenda `8×8px` `0px` |

#### Mapping Seri Warna per Grafik (`PRD §4.5.1`)

1. **Peak Hours Chart (BarChart — distribusi jam 10:00–23:00 / 05:00):**
   - Batang jam normal: `#F5B800` (Tactical Gold) dengan opacity `0.85`; batang puncak tertinggi (`top 2` peak hours): `#FFD026` solid.
   - Jika dibandingkan `Weekday` vs `Weekend`: Weekday `#3A4052` (dengan stroke `#9CA3AF`), Weekend `#F5B800`.
2. **Omzet Sewa Unit vs F&B (Stacked BarChart / LineChart per hari):**
   - **Sewa Unit** (termasuk extend, overtime, add-on, DP hangus): `#F5B800` (Tactical Gold).
   - **Penjualan F&B** (Open-Tab + Counter Sale): `#8B5CF6` (Electric Ultraviolet).
   - Seri opsional (toggle di header): **Paket Deposit Jam** `#38B764`, **Turnamen** `#F97316`.

#### Kartu KPI Admin (`/admin`)

- Grid 4 kolom (`grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3`): Total Omzet, Rasio Okupansi, Rata-rata Durasi Sesi, Tingkat No-Show.
- Struktur: `bg-[#12141A] border border-[#262A36] border-t-2 border-t-[#F5B800] p-4`; label overline `11px` uppercase `#9CA3AF`, nilai besar `JetBrains Mono` `28px` `#F3F4F6`, sub-metadata perbandingan/pecahan di bawahnya.
- **Alert Selisih Kas (`variance ≠ 0`) & `REFUND_DUE`:** diletakkan tepat di bawah KPI bila ada item aktif (`border-l-4 border-l-[#F43F5E] bg-[#12141A]`), dengan nominal variance bertanda eksplisit dalam `JetBrains Mono` dan tautan langsung ke `/admin/reports`.

### 6.2 Pola Navigasi Responsif per Zona

#### A. Zona Publik & Pelanggan (`GUEST`, `CUSTOMER`) — Steam / Epic Top Launcher Bar

- **Top Launcher Bar (`SiteHeader` / `CustomerNav` desktop):**
  - Sticky `top-0 z-40 h-16 bg-[#0E1015] border-b border-[#262A36]`.
  - Kiri: wordmark **PADDOCK** (`Chakra Petch` `20px` `700` tracking `0.08em`, `PAD` `#F3F4F6` + `DOCK` `#F5B800`).
  - Tengah: menu horizontal uppercase (`Chakra Petch` `13px` `600` tracking `0.06em`):
    - Guest: `Beranda`, `Denah Unit`, `Turnamen`
    - Customer: `Dashboard`, `Denah Unit`, `Booking Saya`, `Paket Jam`, `Turnamen`
    - Item aktif: teks `#F5B800` + garis bawah `border-b-2 border-[#F5B800]` penuh tinggi header (`h-16`).
  - Kanan:
    - Guest: tombol `"MASUK"` (`outline`) + `"BOOKING"` (`primary`).
    - Customer: pill saldo jam (`bg-[#12141A] border border-[#262A36] px-2.5 h-9 font-mono text-xs text-[#F5B800]` — mis. `7j 30m`) + menu akun (`Profil`, `Keluar`).
- **`ActiveSessionBanner` (hanya muncul bila Customer memiliki sesi `ACTIVE`):**
  - Strip penuh tepat di bawah header (`bg-[#191C24] border-b border-[#262A36] border-l-4 border-l-[#F5B800] px-4 py-2`): info unit + `CountdownTimer` monospace + tombol langsung `"PESAN F&B"` (`primary`, `h-9`) dengan badge jumlah `PENDING_DELIVERY`.
- **Mobile Bottom Navigation (`< 768px`, khusus `CUSTOMER`):**
  - Fixed `bottom-0 inset-x-0 z-40 h-16 bg-[#0E1015] border-t border-[#262A36] grid grid-cols-5`: `Home`, `Denah`, `Booking` (ikon `#F5B800`), `Paket`, `Turnamen`. Setiap item `min-h-[44px]`, indikator aktif garis atas `border-t-2 border-[#F5B800]`. Konten halaman diberi `pb-20` pada mobile agar tidak tertutup.

#### B. Zona Operasional & Pemilik (`OPERATOR`, `ADMIN`) — Compact Dark Sidebar + Top Status Bar

- **Compact Dark Sidebar:**
  - Desktop (`≥ 1024px`): lebar tetap `w-60` (`240px`), `bg-[#0E1015] border-r border-[#262A36]`.
  - Tablet (`768px–1023px`): collapse menjadi icon rail `w-16` (`64px`) dengan tooltip `0px` saat hover + tombol expand menjadi slide-over drawer.
  - Item navigasi (`h-11 px-3.5 flex items-center gap-3 text-[13px] font-medium text-[#9CA3AF]`):
    - Aktif: `bg-[#191C24] text-[#F3F4F6] border-l-2 border-l-[#F5B800] font-semibold` (ikon `#F5B800`).
    - Hover: `bg-[#12141A] text-[#F3F4F6]`.
  - **Operator items:** `Control Board`, `Reservasi Hari Ini` (badge jumlah melewati grace), `Turnamen`, `Shift Kasir` (kotak status `OPEN`/`CLOSED`). Jika login sebagai `ADMIN`, sertakan tombol switcher `"Ke Panel Admin"` di footer sidebar (dan sebaliknya `"Ke Meja Kasir"` di footer `AdminSideNav`).
  - **Admin items:** `Analytics`, `Unit & Maintenance`, `Katalog Game`, `Tarif & Paket`, `Menu F&B`, `Turnamen`, `Laporan & Audit`.
- **Top Operational Status Bar (`h-14 bg-[#0E1015] border-b border-[#262A36] px-4 flex items-center justify-between gap-3`):**
  - **Operator:** kotak status shift (`OPEN` `#38B764` + nama kasir & jam buka, atau `SHIFT BELUM DIBUKA` `#F43F5E` + tombol `"Buka Shift"`), input scan/cari kode `PADD-XXXX` (`w-56 font-mono`), tombol cepat `"WALK-IN"` (`secondary`) & `"COUNTER F&B"` (`secondary`), jam server WIB (`JetBrains Mono` `13px`).
  - **Admin:** judul halaman aktif / breadcrumb, pemilih periode analitik (di `/admin`), notifikasi ringkas alert (`variance` / `REFUND_DUE`), menu akun.

---

## 7. Loading, Empty & Error States

### 7.1 Sharp `0px` Skeleton Loaders

Seluruh skeleton menggunakan `rounded-none bg-[#191C24] animate-pulse` di dalam kontainer `bg-[#12141A] border border-[#1F232E]` — tanpa `rounded-full` untuk avatar/ikon sekalipun.

| Komponen | Bentuk Skeleton |
|---|---|
| `ConsoleBayCard` / `SessionUnitCard` | Kontainer `border-l-4 border-l-[#262A36] p-3.5`: blok kode `h-5 w-20`, badge `h-4 w-24`, timer/jam `h-7 w-32`, dua tag `h-4 w-16` |
| `UnitTimelineBar` | Bar `h-8 w-full bg-[#191C24]` + 8 tick label `h-3 w-8` |
| `BracketMatchNode` | Kartu `w-[240px] border border-[#1F232E]`: header `h-6`, dua baris slot `h-9` + kotak skor `w-10` |
| `DataTable` | Header statis tetap tampil; 6 baris `h-11` dengan blok lebar bervariasi sesuai kolom |
| `KpiCard` & Chart | 4 kartu `h-28`; area chart `h-72` dengan 8 batang vertikal `0px` tinggi bervariasi |

### 7.2 Empty States Operasional

Struktur standar `EmptyState`: kontainer `bg-[#12141A] border border-dashed border-[#262A36] p-8 text-center max-w-md mx-auto`, ikon Lucide `24px` di dalam kotak `w-12 h-12 bg-[#0E1015] border border-[#262A36] mx-auto flex items-center justify-center text-[#9CA3AF]`, judul `Chakra Petch` 16px, deskripsi 1 kalimat `#9CA3AF`, dan maksimal 1 tombol CTA.

| Konteks | Pesan | CTA |
|---|---|---|
| Filter `/floor-plan` = 0 hasil | "Tidak ada unit yang cocok dengan kombinasi filter saat ini." | `"RESET FILTER"` |
| `/dashboard` tanpa booking | "Belum ada jadwal main mendatang. Cek unit kosong untuk mulai booking." | `"LIHAT DENAH UNIT"` |
| `/packages` ledger kosong | "Belum ada mutasi saldo paket jam." | `"LIHAT PAKET JAM"` |
| `/operator/bookings` kosong | "Tidak ada reservasi online untuk hari ini." | `"BUAT WALK-IN"` |
| `/operator/tournaments` tidak ada `ONGOING` | "Belum ada turnamen yang sedang berlangsung." | — |
| `/tournaments/:id` sebelum bracket dibuat | "Bracket akan dibentuk otomatis setelah admin menutup pendaftaran." | — |
| `/admin/reports` filter tanpa hasil | "Tidak ditemukan transaksi pada rentang dan filter terpilih." | `"RESET FILTER"` |

### 7.3 Error States & Stale Polling Feedback

- **Error halaman / gagal muat awal (`ErrorState`):** `bg-[#12141A] border border-[#F43F5E]/40 border-l-4 border-l-[#F43F5E] p-6` dengan kode error ringkas (`font-mono text-xs text-[#F43F5E]`), pesan ramah bahasa Indonesia, dan tombol `"COBA LAGI"`.
- **Gagal polling (`/floor-plan`, `/operator`, bracket):** jangan hapus data terakhir yang sudah tampil; munculkan strip tipis di bawah topbar (`bg-[#F97316]/15 border-b border-[#F97316] text-[#F97316] text-xs px-4 py-1.5 font-mono`) bertuliskan `"Koneksi terputus — menampilkan data terakhir pukul 19:24:10 · Mencoba ulang..."`.
- **Halaman `403` & `404` (`ForbiddenPage`, `NotFoundPage`):** tampilkan kode besar `403` / `404` dalam `Chakra Petch` `56px` `#F5B800`, penjelasan 1 kalimat, dan tombol tunggal kembali ke home sesuai role user.

### 7.4 Banner Mode Sandbox Midtrans (`SandboxNotice`)

Ditampilkan di `/booking/new`, `/bookings/:id` (saat `PENDING_PAYMENT`), `/packages`, dan `/tournaments/:id` (registrasi berbayar):

```text
+================================================================+
|█ [FlaskConical] MODE SANDBOX MIDTRANS                          |
|█ Pembayaran berjalan di lingkungan uji coba — tidak ada uang   |
|█ sungguhan yang didebit.                                       |
|█                                                               |
|█ [CEK STATUS PEMBAYARAN]   [SIMULASIKAN BAYAR SUKSES (DEMO)]   |
+================================================================+
```

- **Styling:** `rounded-none bg-[#191C24] border border-[#F5B800]/40 border-l-4 border-l-[#F5B800] p-4`.
- **Label:** `Chakra Petch` `12px` bold uppercase `#F5B800`.
- **Tombol `"SIMULASIKAN BAYAR SUKSES"`:** hanya dirender saat `paymentSimulatorEnabled = true` (`PRD FR-BKG-09`), menggunakan varian `outline` dengan border `#F5B800` dan tag `[DEMO]` monospace agar jelas terpisah dari tombol `"BAYAR VIA MIDTRANS SNAP"` (`primary`). Setelah terselesaikan lewat simulator, badge kecil `SIMULASI` (`bg-[#0E1015] border-[#3A4052] text-[#9CA3AF] font-mono text-[10px]`) tampil pada rincian pembayaran.

---

## 8. Implementation Checklist & Guardrails

Sebelum PR/fase dianggap selesai secara visual, verifikasi butir berikut:

- [ ] **Zero-radius audit:** pencarian regex `rounded-(?!none)` di `src/` menghasilkan **0** temuan.
- [ ] **Zero-slop audit:** pencarian `backdrop-blur`, `shadow-(md|lg|xl|2xl)`, dan `bg-gradient` di `src/` menghasilkan **0** temuan (kecuali jika ada pengecualian eksplisit yang disetujui).
- [ ] **Font & tabular audit:** seluruh countdown timer, slot waktu, kode `PADD-XXXX`, nominal Rupiah, variance shift, dan skor turnamen menggunakan `font-mono tabular-nums`.
- [ ] **Kontras & aksesibilitas:** `--text-muted` (`#6B7280`) tidak pernah dipakai untuk label wajib baca atau pesan error; setiap indikator status memiliki ikon + teks; fokus keyboard terlihat jelas (`outline-[#F5B800]`).
- [ ] **Ergonomi kasir:** seluruh tombol aksi di `/operator` dan drawer terkait memiliki tinggi minimal `44px`; QR Code pada `QrPass` selalu memiliki bingkai putih murni (`#FFFFFF`).
- [ ] **Cetak thermal:** `/operator/receipt/:id` tampil hitam-putih bersih tanpa elemen navigasi pada print preview Chrome `58mm` dan `80mm`.
