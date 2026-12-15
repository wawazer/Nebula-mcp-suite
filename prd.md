# Product Requirements Document (PRD) — Nebula MCP Suite

> **Dokumen ini adalah ringkasan konteks & spesifikasi produk** untuk repository `mcp_antigravity` (`nebula-mcp-suite`), sehingga sesi pengembangan berikutnya tidak perlu membaca seluruh file dari awal.

---

## 1. Ringkasan Produk

- **Nama Paket:** `nebula-mcp-suite` (CLI binary: `nebula`)
- **Versi Saat Ini:** `1.0.0`
- **Lisensi:** MIT (turunan/rebranding dari `AdhaRafi/antigravity-mcp-starter-pack`)
- **Runtime:** Node.js `>= 20.0.0` (ES Modules, **0 dependency eksternal**)
- **Tujuan Utama:** Menyediakan katalog kurasi **39 MCP Server**, **7 Curated Bundles**, **2 Bundled Agent Skills**, dan **CLI Installer zero-dependency** untuk **Google Antigravity** (serta kompatibel dengan Claude Code, Cursor, Codex, dan MCP client standar lainnya).

### Masalah yang Diselesaikan
1. Memasang terlalu banyak MCP server sekaligus membuat RAM dan *baseline context window* (skema tool) membengkak.
2. Pemula kesulitan memilih MCP yang sesuai kebutuhan dan menyusun `mcp_config.json` tanpa risiko menimpa konfigurasi/API key yang sudah ada.
3. Dibutuhkan workflow siap pakai (*skills*) untuk kebutuhan spesifik seperti *motion graphics* dan *image-first UI* tanpa bergantung pada tool berbayar.

---

## 2. Target Pengguna

- **Developer & AI Engineer:** Membutuhkan setup MCP harian (`core-dev`, `web-debug`, `data-db`) yang cepat dan aman.
- **UI/UX Designer & Frontend Dev:** Mengubah desain Figma ke kode, audit kontras WCAG, dan workflow *image-first UI* (`design-ui`, `/nebula-image-first-ui`).
- **Content Creator & 3D/Motion Creator:** Membuat video animasi, *kinetic typography*, *auto-caption*, dan aset 3D tanpa After Effects (`motion-video`, `content-video`, `3d-creative`, `/nebula-motion`).

---

## 3. Arsitektur & Peta File Penting (Single Source of Truth)

| File / Folder | Peran |
| :--- | :--- |
| `bin/cli.js` | Entrypoint CLI `nebula` (zero-dependency, Node ESM). |
| `catalog.json` | Indeks metadata **39 MCP server** dalam **5 kategori** (`design-ui`, `3d-game`, `content-docs`, `browser-research`, `dev-cloud`). |
| `bundles.json` | Definisi **7 curated bundles** (`core-dev`, `design-ui`, `3d-creative`, `content-video`, `motion-video`, `web-debug`, `data-db`). |
| `mcp_config.example.json` | *Single source of truth* template konfigurasi MCP bersih (100% bebas secret/API key/path pribadi; memakai placeholder `<UPPER_SNAKE_CASE>`). |
| `skills/nebula-motion/SKILL.md` | Skill `/nebula-motion` — workflow video animasi & motion graphics (engine choice, canvas/safe-zone, motion craft, render & FFmpeg). |
| `skills/nebula-image-first-ui/SKILL.md` | Skill `/nebula-image-first-ui` — workflow UI 4 langkah (*set direction → lock target image → 1:1 code → render & compare*). |
| `tests/cli.test.js` | Automated test suite berbasis `node:test` (`npm test`). |
| `README.md` / `README.en.md` | Dokumentasi utama (ID & EN). |
| `CATALOG.md` | Dokumentasi tabel lengkap 39 MCP server. |
| `SECURITY.md` | Kebijakan keamanan secret/API key & panduan fork aman. |
| `assets/` | `banner.svg` & `nebula-mark.svg`. |

---

## 4. Spesifikasi Fungsional CLI (`bin/cli.js`)

### Perintah yang Tersedia
1. `nebula list [--category <id>]` — Menampilkan daftar MCP server (opsional filter kategori).
2. `nebula search <query>` — Mencari server berdasarkan `id`, `category`, `summary`, `install`, atau `tags`.
3. `nebula bundles` — Menampilkan semua bundle beserta deskripsi dan daftar servernya.
4. `nebula skills` — Menampilkan daftar skill bawaan di `skills/`.
5. `nebula install <server...> | --bundle <name> [--force] [--dry-run] [--config <path>]`
   - Menggabungkan server terpilih dari `mcp_config.example.json` ke target `mcp_config.json`.
   - **Safe merge:** Secara default me-skip server yang sudah ada agar API key pengguna tidak tertimpa (kecuali memakai `--force`).
   - **Auto-backup:** Membuat backup `.bak` sebelum menimpa file config yang sudah ada.
   - **Placeholder detection:** Mendeteksi pola `<[A-Z0-9_]+>` dan mengingatkan pengguna untuk mengisinya.
6. `nebula install-skill <name...> [--force] [--dry-run] [--skills-dir <path>]`
   - Menyalin folder skill dari `skills/` ke direktori skills target.
7. `nebula doctor [--config <path>]`
   - Mengecek ketersediaan runtime (`node`, `npx`, `python`, `uvx`, `git`, `ffmpeg`) dan status file config.
8. `nebula version` / `-v, --version` — Menampilkan nama produk dan versi dari `package.json`.

### Resolusi Path Default & Environment Variable
- **Config MCP default:** `NEBULA_MCP_CONFIG` → fallback `AG_MCP_CONFIG` → `~/.gemini/config/mcp_config.json`
- **Direktori Skills default:** `NEBULA_SKILLS_DIR` → fallback `AG_SKILLS_DIR` → `~/.gemini/config/skills`

---

## 5. Kebutuhan Non-Fungsional & Keamanan

1. **Zero External Dependencies:** Tidak memerlukan `npm install`; harus berjalan langsung via `node bin/cli.js` atau `npx` pada Node.js `>= 20`.
2. **Keamanan Konfigurasi:**
   - `mcp_config.example.json` wajib bebas token, API key, dan path lokal pribadi.
   - `.gitignore` wajib memblokir `mcp_config.json` dan file secret agar tidak ter-commit.
3. **Konsistensi Data:**
   - Setiap `id` di `bundles.json` harus valid dan ada di `catalog.json` serta `mcp_config.example.json`.
   - Jumlah server dan bundle di `README.md`, `README.en.md`, dan `CATALOG.md` harus sinkron dengan `catalog.json` dan `bundles.json`.

---

## 6. Checklist Rilis & Pemeliharaan

Sebelum publish / update versi:
- [x] Ganti placeholder `YOUR_GITHUB_USERNAME` di `package.json`, `README.md`, dan `README.en.md` (menjadi `wawazer/Nebula-mcp-suite`).
- [x] Sinkronkan nomor versi di `package.json`, `catalog.json`, `bundles.json`, dan badge `README*.md` (`1.0.0`).
- [x] Pastikan `npm test` (`node --test`) lulus 100% *(8/8 test pass pada Node `v26.15.0`)*.
- [x] Audit `mcp_config.example.json` agar tidak ada credential asli & buat `.gitignore` sesuai `SECURITY.md`.
- [x] Putuskan apakah subfolder `antigravity-mcp-starter-pack/` tetap dipertahankan sebagai arsip atau dibersihkan sebelum rilis publik *(sudah dibersihkan)*.
