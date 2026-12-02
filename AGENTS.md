# PadDock — Workspace Agent Rules (Auto-Loaded)

Setiap sesi di workspace ini **WAJIB** mengikuti aturan berikut sebelum membaca, merancang, atau mengubah kode:

## 1. Source of Truth (Urutan Prioritas)
1. `AGENT_RULES.md` — Kontrak teknis, arsitektur, keamanan, konkurensi DB, port Docker `5434:5432`, dan gerbang QA per fase.
2. `PRD.md` — Spesifikasi produk, RBAC, business rules, skema Prisma + SQL custom, kontrak API/Server Actions, dan Roadmap Fase 1–5.
3. `DESIGN_SYSTEM.md` — Token warna Steam/Epic Dark Launcher, aturan mutlak `0px` (`rounded-none`), tipografi (`Chakra Petch`, `Inter`, `JetBrains Mono tabular-nums`), komponen domain, dan logo resmi (**Opsi 1 — Tactical P**).

## 2. Panduan Skill yang Digunakan
- **Gunakan saat relevan:**
  - `antislop-ui`, `antislop-human` — audit kontras WCAG 2.2, aksesibilitas keyboard/form (tetap tunduk pada aturan `0px` di `DESIGN_SYSTEM.md`).
  - `antislop-layoutmobile`, `mobile-native` — optimasi mobile (`360px`) untuk zona Publik & Customer.
  - `ask-sonner` — integrasi Toast Sonner versi `0px`.
  - `break-ui` — uji edge case UI (data ekstrem/kosong) di akhir fase UI.
  - `security-audit` — audit webhook Midtrans `SHA-512`, RBAC, anti-IDOR, dan CSV export.
  - `investigate-first`, `surgical-patch`, `ponytail-review`, `verify-and-stop` — debugging, perbaikan terarah, dan verifikasi akhir fase.
- **DILARANG dipakai di proyek ini (berbenturan dengan `DESIGN_SYSTEM.md` / stack):**
  - `design-taste-frontend` (khusus marketing showcase, konflik dengan UI operasional PadDock).
  - `apple-design` (memakai glassmorphism/translucent yang dilarang).
  - Skill non-web (`animate-expo`, `write-swift`).

## 3. Git Branching & Conventional Commits
- **DILARANG** mengembangkan kode langsung di branch `main`.
- **Branch utama:**
  - `main` — baseline stabil / siap rilis (hanya menerima merge dari `develop` setelah QA lulus).
  - `develop` — branch integrasi pengembangan aktif.
  - Branch jangka pendek opsional per fase/modul (`feat/phase-1-foundation`, `feat/<modul>`, `fix/<isu>`) dibuat dari `develop`, di-merge kembali ke `develop`, lalu dihapus setelah selesai.
- **Granular staging:** **DILARANG** menjalankan `git add .` secara membabi buta lintas modul; stage file secara eksplisit per modul/perubahan (`git add <path>`).
- **Format commit:** wajib **Conventional Commits** (`docs(scope): ...`, `feat(scope): ...`, `fix(scope): ...`, `refactor(scope): ...`, `test(scope): ...`, `chore(scope): ...`).
