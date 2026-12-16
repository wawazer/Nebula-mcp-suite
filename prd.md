# Product Requirements Document (PRD) — Nebula MCP Suite

> **Dokumen ini adalah acuan perencanaan pengembangan tahap berikutnya** untuk repository `mcp_antigravity` (`nebula-mcp-suite`). Dokumen ini merangkum baseline produk saat ini, celah yang akan ditutup, spesifikasi fitur yang direncanakan, serta checklist rilis agar sesi pengembangan berikutnya bisa langsung bekerja tanpa membaca ulang seluruh repo.

---

## 1. Ringkasan Produk

- **Nama Paket:** `nebula-mcp-suite` (CLI binary: `nebula`)
- **Versi Baseline Saat Ini:** `1.0.0`
- **Target Rilis Pengembangan:** `1.1.0` → `1.2.0` → `1.3.0`
- **Lisensi:** MIT (turunan/rebranding dari `AdhaRafi/antigravity-mcp-starter-pack`)
- **Runtime:** Node.js `>= 20.0.0` (ES Modules, **0 dependency eksternal**)
- **Tujuan Utama:** Katalog kurasi **39 MCP Server**, **7 Curated Bundles**, **2 Bundled Agent Skills**, dan CLI installer zero-dependency untuk **Google Antigravity** (kompatibel dengan Claude Code/Desktop, Cursor, VS Code, Codex, dan MCP client standar lainnya).

### Masalah yang Diselesaikan
1. Memasang terlalu banyak MCP server sekaligus membuat RAM dan *baseline context window* (skema tool) membengkak.
2. Pemula kesulitan memilih MCP yang sesuai kebutuhan, menyusun `mcp_config.json`, dan memindahkannya ke client lain tanpa risiko menimpa API key yang sudah ada.
3. Dibutuhkan workflow siap pakai (*skills*) untuk kebutuhan spesifik seperti *motion graphics* dan *image-first UI* tanpa bergantung pada tool berbayar.
4. Pengguna dan maintainer butuh cara aman untuk mengaudit, memvalidasi, dan mengotomasi pengelolaan konfigurasi MCP.

---

## 2. Target Pengguna

- **Developer & AI Engineer:** Setup MCP harian cepat (`core-dev`, `web-debug`, `data-db`), audit config, dan otomasi via `--json`/CI.
- **UI/UX Designer & Frontend Dev:** Alur Figma → kode, audit kontras WCAG, dan workflow *image-first UI* (`design-ui`, `/nebula-image-first-ui`).
- **Content Creator & 3D/Motion Creator:** Video animasi, *kinetic typography*, *auto-caption*, dan aset 3D tanpa After Effects (`motion-video`, `content-video`, `3d-creative`, `/nebula-motion`).
- **Maintainer / Kontributor Repo:** Menjaga sinkronisasi katalog, bundle, template config, dan dokumentasi lewat validasi otomatis + CI.

---

## 3. Baseline Saat Ini (v1.0.0)

### Peta File Penting (Single Source of Truth)

| File / Folder | Peran |
| :--- | :--- |
| `bin/cli.js` | Entrypoint CLI `nebula` (zero-dependency, Node ESM). |
| `catalog.json` | Indeks metadata **39 MCP server** dalam **5 kategori** (`design-ui`, `3d-game`, `content-docs`, `browser-research`, `dev-cloud`). |
| `bundles.json` | Definisi **7 curated bundles** (`core-dev`, `design-ui`, `3d-creative`, `content-video`, `motion-video`, `web-debug`, `data-db`). |
| `mcp_config.example.json` | Template konfigurasi MCP bersih (100% bebas secret/API key/path pribadi; placeholder `<UPPER_SNAKE_CASE>`). |
| `skills/nebula-motion/SKILL.md` | Skill `/nebula-motion` — workflow video animasi & motion graphics. |
| `skills/nebula-image-first-ui/SKILL.md` | Skill `/nebula-image-first-ui` — workflow UI 4 langkah (*set direction → lock target image → 1:1 code → render & compare*). |
| `tests/cli.test.js` | Test suite `node:test` (saat ini **10 test lulus** via `node --test`). |
| `README.md` / `README.en.md` | Dokumentasi utama (ID & EN). |
| `CATALOG.md` | Tabel lengkap 39 MCP server. |
| `SECURITY.md` | Kebijakan keamanan secret/API key & panduan fork aman. |
| `assets/` | `banner.svg` & `nebula-mark.svg`. |

### Perintah CLI yang Sudah Ada

1. `nebula list [--category <id>]`
2. `nebula search <query>`
3. `nebula bundles`
4. `nebula skills`
5. `nebula init [--bundle <name>] [--yes] [--dry-run] [--config <path>] [--skills-dir <path>]`
   - Wizard interaktif (mode bundle / pilih server per kategori, opsi pasang skill, ringkasan + konfirmasi); `--yes --bundle <name>` untuk non-interaktif; aman untuk EOF/non-TTY dan Ctrl+C.
6. `nebula install <server...> | --bundle <name> [--force] [--dry-run] [--config <path>]`
   - Safe merge (skip entry yang sudah ada kecuali `--force`), auto-backup `.bak`, deteksi placeholder, guard JSON rusak.
7. `nebula uninstall <server...> | --bundle <name> [--dry-run] [--config <path>]` (alias `remove`, `rm`)
   - Hapus entry terpilih, backup `.bak`, laporkan server yang memang belum terpasang.
8. `nebula install-skill <name...> [--force] [--dry-run] [--skills-dir <path>]`
9. `nebula status [--config <path>]` (alias `audit`)
   - Ringkasan server terpasang, status `ready` / `needs values` / `custom`, placeholder tersisa, cakupan bundle.
10. `nebula validate [--repo-only] [--config <path>]`
    - Validasi repo (versi, katalog, contoh config + deteksi pola secret, integritas bundle) dan config target. Ringkasan `pass/fail/skip/warning`; config target eksplisit (`--config`) bersifat strict, sedangkan config default yang rusak hanya `WARN` (exit 0). `--repo-only` melewati pengecekan config target.
11. `nebula export --client <claude|cursor|vscode|codex> [--config <path>] [--out <path>]`
    - Ekspor ke format Claude/Cursor (`mcpServers`), VS Code (`servers` + `type`), Codex (TOML `[mcp_servers.*]`).
12. `nebula doctor [--config <path>]`
13. `nebula version` / `-v, --version`

### Resolusi Path Default & Environment Variable
- **Config MCP default:** `NEBULA_MCP_CONFIG` → fallback `AG_MCP_CONFIG` → `~/.gemini/config/mcp_config.json`
- **Direktori Skills default:** `NEBULA_SKILLS_DIR` → fallback `AG_SKILLS_DIR` → `~/.gemini/config/skills`

### Celah & Kendala yang Diketahui
- **Belum ada output `--json`:** sulit diotomasi/script tanpa parsing teks bebas (rencana v1.1.0 — 1.2).
- **Output terminal belum berwarna/rapi:** belum ada dukungan ANSI/`NO_COLOR` (rencana v1.1.0 — 1.4).
- **Belum ada pembaruan template:** jika `mcp_config.example.json` berubah di versi baru, belum ada perintah untuk sinkronisasi/diff entry terpasang (rencana v1.2.0).
- **Belum ada CI & validasi dokumentasi:** jumlah server/bundle di README/CATALOG belum dicek otomatis; belum ada GitHub Actions; belum ada `CHANGELOG.md`/`CONTRIBUTING.md` (rencana v1.3.0).
- **Cakupan test masih terbatas:** 10 test lulus, belum menguji `--json`, validasi dokumen, dan export semua client sekaligus.
- **Katalog/skill masih bisa diperluas:** 39 server, 7 bundle, 2 skill; dibutuhkan proses kontribusi yang tervalidasi.
- *(Selesai di v1.1.0)* Wizard `init` dan pemisahan semantik `validate` (`--repo-only`, warning vs strict) sudah diimplementasikan.

---

## 4. Rencana Pengembangan (Roadmap)

### Fase 1 — v1.1.0: CLI UX & Otomasi
**Tujuan:** Mempermudah pengguna baru dan membuat CLI ramah skrip/CI.

#### 1.1 `nebula init` (Interactive Wizard)
- Sintaks: `nebula init [--config <path>] [--skills-dir <path>] [--bundle <name>] [--dry-run] [--yes]`
- Perilaku:
  1. Deteksi config target & tampilkan ringkasan (exists/not, server terpasang).
  2. Jika `--bundle`/`--yes` tidak diberikan, tampilkan pilihan mode: *Bundle* atau *Pilih server per kategori*.
  3. Pengguna memilih bundle (7 opsi) atau server (multi-select sederhana berbasis nomor, misal `1,3,5`).
  4. Opsional: tawarkan pemasangan bundled skills.
  5. Tampilkan ringkasan perubahan + placeholder yang perlu diisi, minta konfirmasi sebelum menulis.
  6. Mendukung `--dry-run` untuk melihat rencana tanpa menulis file.
- Batasan: gunakan `node:readline/promises` (tanpa dependency); input non-TTY atau `--yes` harus fallback aman (tidak menggantung); Ctrl+C keluar bersih tanpa menulis config.
- Acceptance criteria:
  - [x] Mode interaktif memilih bundle/server per kategori lalu menulis config dengan perilaku safe-merge yang sama seperti `install`.
  - [x] `--yes --bundle <name>` berjalan non-interaktif dan dapat dites otomatis.
  - [x] `--dry-run` tidak membuat/mengubah file apa pun.
  - [x] Ada test otomatis untuk minimal alur `--yes`, pilihan numerik, dan pembatalan (termasuk EOF/non-TTY fallback).
- **Status:** ✅ Selesai (v1.1.0).

#### 1.2 Flag `--json` untuk Perintah Read-Only/Report
- Cakupan minimal: `list`, `search`, `bundles`, `skills`, `status`, `validate`, `doctor`, `export` (opsional: `install --dry-run --json`).
- Kontrak:
  - stdout hanya berisi JSON valid (tanpa teks dekoratif); error tetap ke stderr dengan exit code non-zero.
  - `validate --json` mengeluarkan `{ ok, checks: [{ name, status: "pass"|"skip"|"fail", message }] }`.
  - `status --json` mengeluarkan `{ configPath, exists, installed: [{ id, status, placeholders }], bundles: {...} }`.
  - `list/search` mengeluarkan array/objek sesuai data `catalog.json`.
- Acceptance criteria:
  - [ ] Semua perintah di atas menghasilkan JSON yang bisa di-`JSON.parse`.
  - [ ] Perilaku default (tanpa `--json`) tidak berubah.

#### 1.3 Perbaikan Semantik `validate`
- Pisahkan validasi menjadi:
  - **Repo validation** (selalu jalan): versi, katalog, example config, bundles, sinkronisasi dokumen (lihat 3.1).
  - **Target config validation** (jalan bila `--config` diberikan atau file default ada).
- Tambahkan `--repo-only` untuk melewati config target, dan pertahankan exit code non-zero bila ada `FAIL`.
- Tampilkan ringkasan jelas (`N pass, M fail, K skip, K warning`) serta dukung `--json`.
- **Status:** ✅ Selesai (v1.1.0) — `--repo-only`, ringkasan `pass/fail/skip/warning`, config default rusak = `WARN` (exit 0), `--config` eksplisit tetap strict. Bagian `--json` dikerjakan di 1.2.

#### 1.4 Output Ramah Terminal
- Warna ANSI opsional untuk status `PASS/FAIL/SKIP`, status `ready/needs values/custom`, dan pesan error.
- Hormati `NO_COLOR=1` dan non-TTY (tanpa escape code saat dipipe).
- Tanpa dependency eksternal.

---

### Fase 2 — v1.2.0: Siklus Hidup Config & Dukungan Client
**Tujuan:** Memudahkan config yang sudah berjalan tetap sinkron dengan template dan makin banyak client.

#### 2.1 `nebula update [server... | --all]`
- Membandingkan entry di config target dengan `mcp_config.example.json` dan menampilkan diff ringkas (field berubah).
- Mode default: hanya menampilkan entry yang berbeda/ketinggalan; `--apply` menulis pembaruan untuk entry yang dipilih dengan backup `.bak`.
- Tidak menimpa nilai placeholder yang sudah diisi pengguna kecuali `--force`.

#### 2.2 `nebula diff [--config <path>]`
- Menampilkan perbedaan entry config target vs template: `unchanged`, `modified`, `missing-in-template`, `missing-in-config`, dan placeholder yang belum diisi.

#### 2.3 Perluasan `export`
- Dukung `--all` atau `--out-dir <dir>` untuk menghasilkan file untuk semua client sekaligus (`claude`, `cursor`, `vscode`, `codex`).
- Validasi client alias dan dokumentasi lokasi default tiap client di README.
- (Opsional) `export --client vscode --inputs` untuk menghasilkan blok `inputs` VS Code bagi placeholder sensitif.

#### 2.4 `nebula doctor --verbose` (opsional)
- Menampilkan path config/skills efektif, sumber environment variable yang dipakai, dan ringkasan `status` singkat.

---

### Fase 3 — v1.3.0: Katalog, Skill & Kualitas
**Tujuan:** Memperluas isi produk dengan proses kontribusi yang aman dan tervalidasi.

#### 3.1 Validasi Sinkronisasi Dokumentasi
- `validate` (dan `npm run validate`) mengecek:
  - Jumlah server & kategori di `README.md`, `README.en.md`, `CATALOG.md` sesuai `catalog.json`.
  - Daftar bundle dan jumlah server di README sesuai `bundles.json`.
  - Setiap `id` di `CATALOG.md` ada di `catalog.json` dan sebaliknya.
  - Frontmatter `SKILL.md` memiliki `name` dan `description` valid; nama folder = `name`.
- Acceptance criteria:
  - [ ] `node bin/cli.js validate` gagal bila ada dokumen tidak sinkron.
  - [ ] `npm run validate` tersedia di `package.json`.

#### 3.2 Penambahan Katalog, Bundle & Skill
- Usulan arah (dipilih berdasarkan kebutuhan pengguna, minimal 5 server baru per siklus):
  - Testing & QA (misal tooling E2E/unit/coverage),
  - Security & audit (secret scanning, dependency audit),
  - Dokumentasi & pengetahuan (docs search, note-taking),
  - Mobile/desktop development.
- Tambah minimal 1 bundle baru (misal `security-audit` atau `docs-knowledge`) dan 1 skill baru bila alur kerjanya matang.
- Semua entri wajib lolos `validate`, bebas secret, dan terdokumentasi di README (ID/EN) + CATALOG.md.

#### 3.3 Skill Berkualitas
- Pastikan setiap `SKILL.md` punya frontmatter `name` + `description` yang memicu pemakaian otomatis, langkah actionable, dan batasan jelas.
- (Opsional) Skill baru: `/nebula-security-audit` atau `/nebula-testing`.

#### 3.4 Infrastruktur Repo & Rilis
- GitHub Actions:
  - Matrix Node `20`, `22`, `24` (dan/atau versi LTS terbaru) menjalankan `node --test` dan `node bin/cli.js validate --repo-only`.
  - Cek `npm pack --dry-run` agar isi paket sesuai `files` di `package.json`.
- Tambah `CHANGELOG.md` (Keep a Changelog), `CONTRIBUTING.md`, template Issue/PR.
- Tambah script `package.json`: `"validate": "node bin/cli.js validate --repo-only"`.
- Pastikan sinkronisasi versi `package.json`, `catalog.json`, `bundles.json`, dan badge README saat rilis.
- Perluas test: `--json`, wizard, validate dokumen, export semua client, edge case argumen tidak lengkap (`--config` tanpa nilai, dll).

---

## 5. Kebutuhan Non-Fungsional & Keamanan

1. **Zero External Dependencies:** tetap tanpa `npm install`; berjalan via `node bin/cli.js` atau `npx` pada Node.js `>= 20`.
2. **Keamanan Konfigurasi:**
   - `mcp_config.example.json` wajib bebas token, API key, dan path lokal pribadi.
   - `.gitignore` wajib memblokir `mcp_config.json`, `*.bak`, `.env`, `*.key`, `*.pem`, `*secret*`, `*token*`, `dbhub.toml`.
   - Semua perintah yang menulis config/skills wajib: validasi input, tolak JSON rusak, dan backup `.bak` sebelum menimpa.
   - `validate` mendeteksi pola secret umum (`ghp_`, `github_pat_`, `sk-`, `AKIA`, JWT) di example config.
3. **Konsistensi Data:**
   - Setiap `id` di `bundles.json` valid dan ada di `catalog.json` serta `mcp_config.example.json`.
   - Jumlah server/bundle di README (ID/EN), CATALOG.md sinkron dengan JSON.
4. **Kompatibilitas:** perilaku default perintah lama tidak boleh breaking; opsi baru bersifat aditif.
5. **Keterujian:** setiap fitur baru wajib punya test `node:test` dan lulus di Node 20+.

---

## 6. Prioritas & Estimasi Milestone

| Milestone | Fokus | Prioritas | Definisi Selesai |
| --- | --- | --- | --- |
| **v1.1.0** | `init`, `--json`, validate terpisah, output terminal | P0 | Semua acceptance criteria Fase 1 terpenuhi, test lulus, README ID/EN + PRD diperbarui |
| **v1.2.0** | `update`, `diff`, perluasan `export` | P1 | Perintah berfungsi dengan backup & test; dokumentasi client diperbarui |
| **v1.3.0** | Validasi dokumen, konten baru, CI & rilis | P1/P2 | CI hijau di Node 20/22/24, `validate` cek dokumen, CHANGELOG/CONTRIBUTING ada |

**Urutan eksekusi yang disarankan:** 1.3 (pisahkan validate + `--repo-only`) → 1.1 (`init --yes` dulu, lalu interaktif) → 1.2 (`--json`) → 2.2 (`diff`) → 2.1 (`update`) → 3.1/3.4 (CI + validasi dokumen) → 2.3/3.2/3.3.

---

## 7. Di Luar Cakupan (Sementara)
- GUI/web app atau TUI full-screen berbasis library eksternal.
- Instalasi otomatis dependency runtime (`python`, `uvx`, `ffmpeg`, dsb.) — `doctor` hanya melaporkan status.
- Sinkronisasi otomatis API key ke secret manager.
- Publikasi ke npm registry (tetap distribusi via GitHub/npx sampai ada keputusan rilis).

---

## 8. Pertanyaan Terbuka
- Apakah `validate` default harus selalu mengecek config lokal (dan gagal bila rusak) atau cukup warning kecuali `--config` diberikan? *(Usulan: pisahkan `--repo-only`, default tetap cek config bila ada, tapi tambahkan ringkasan `pass/fail/skip`.)*
- Format TOML Codex: apakah perlu dukungan `bearer_token_env_var` untuk menghindari token literal di file?
- Apakah `init` perlu mendukung pemilihan client target (Antigravity/Claude/Cursor/VS Code/Codex) sekaligus ekspor?
- Kriteria kontribusi minimum untuk server baru (misal wajib open-source, ada maintenance, tidak butuh akun berbayar).

---

## 9. Checklist Rilis Berikutnya (Template)

Sebelum menaikkan versi & publish:
- [ ] Semua fitur milestone punya test dan `node --test` lulus 100%.
- [ ] `node bin/cli.js validate --repo-only` lulus.
- [ ] Versi di `package.json`, `catalog.json`, `bundles.json`, dan badge `README*.md` sinkron.
- [ ] `README.md`, `README.en.md`, `CATALOG.md`, `prd.md`, `CHANGELOG.md` diperbarui.
- [ ] Audit `mcp_config.example.json` bebas credential asli/path pribadi.
- [ ] `npm pack --dry-run` memuat file yang benar (tanpa test/secret).
- [ ] Uji manual perintah baru di Node 20+ (dan non-TTY/`NO_COLOR=1`).
