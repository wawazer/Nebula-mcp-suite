# Product Requirements Document (PRD) — Nebula MCP Suite

> **Dokumen ini adalah acuan perencanaan pengembangan tahap berikutnya** untuk repository `mcp_antigravity` (`nebula-mcp-suite`). Dokumen ini merangkum baseline produk saat ini, celah yang akan ditutup, spesifikasi fitur yang direncanakan, serta checklist rilis agar sesi pengembangan berikutnya bisa langsung bekerja tanpa membaca ulang seluruh repo.

---

## 1. Ringkasan Produk

- **Nama Paket:** `nebula-mcp-suite` (CLI binary: `nebula`)
- **Versi Paket Saat Ini:** `1.2.0` *(dirilis)*
- **Status Pengembangan:** ✅ v1.2.0 dirilis (16/16 test lulus) · ▶️ fokus berikutnya **v1.3.0**
- **Target Rilis Pengembangan:** `1.1.0` (rilis) → `1.2.0` (rilis) → `1.3.0`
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

## 3. Baseline Saat Ini (paket `1.2.0`)

### Status Implementasi v1.1.0

| Fitur | Status | Bukti |
| --- | :---: | --- |
| 1.1 `nebula init` (interaktif & `--yes --bundle`) | ✅ | 2 test (`init --yes`, `init interactive`) |
| 1.2 `--json` (list/search/bundles/skills/status/validate/doctor/export) | ✅ | 2 test (`--json` report, `--json` status/validate/export) |
| 1.3 `validate` terpisah (`--repo-only`, strict vs warning) | ✅ | test `validate checks repo data and target config status` |
| 1.4 Output warna (`NO_COLOR`/`FORCE_COLOR`/TTY) | ✅ | test `terminal colors respect TTY, FORCE_COLOR, and NO_COLOR` |
| Total test suite `node --test` | ✅ | **16 test lulus** (Node v26.15.0) |
| 2.1 `nebula update` (v1.2.0) | ✅ | test `update previews outdated entries, applies with backup while preserving filled values, and supports force/json/bundle` |
| 2.2 `nebula diff` (v1.2.0) | ✅ | test `diff reports unchanged, modified, missing entries, placeholders, and --json output` |
| 2.3 `export --all/--out-dir/--inputs` (v1.2.0) | ✅ | test `export --all/--out-dir writes per-client files, stays inside out-dir, and supports VS Code --inputs` |

### Peta File Penting (Single Source of Truth)

| File / Folder | Peran |
| :--- | :--- |
| `bin/cli.js` | Entrypoint CLI `nebula` (zero-dependency, Node ESM). |
| `catalog.json` | Indeks metadata **39 MCP server** dalam **5 kategori** (`design-ui`, `3d-game`, `content-docs`, `browser-research`, `dev-cloud`). |
| `bundles.json` | Definisi **7 curated bundles** (`core-dev`, `design-ui`, `3d-creative`, `content-video`, `motion-video`, `web-debug`, `data-db`). |
| `mcp_config.example.json` | Template konfigurasi MCP bersih (100% bebas secret/API key/path pribadi; placeholder `<UPPER_SNAKE_CASE>`). |
| `skills/nebula-motion/SKILL.md` | Skill `/nebula-motion` — workflow video animasi & motion graphics. |
| `skills/nebula-image-first-ui/SKILL.md` | Skill `/nebula-image-first-ui` — workflow UI 4 langkah (*set direction → lock target image → 1:1 code → render & compare*). |
| `tests/cli.test.js` | Test suite `node:test` (saat ini **16 test lulus** via `node --test`). |
| `README.md` / `README.en.md` | Dokumentasi utama (ID & EN). |
| `CATALOG.md` | Tabel lengkap 39 MCP server. |
| `SECURITY.md` | Kebijakan keamanan secret/API key & panduan fork aman. |
| `assets/` | `banner.svg` & `nebula-mark.svg`. |

### Perintah CLI yang Sudah Ada

1. `nebula list [--category <id>] [--json]`
2. `nebula search <query> [--json]`
3. `nebula bundles [--json]`
4. `nebula skills [--json]`
5. `nebula init [--bundle <name>] [--yes] [--dry-run] [--config <path>] [--skills-dir <path>]`
   - Wizard interaktif (mode bundle / pilih server per kategori, opsi pasang skill, ringkasan + konfirmasi); `--yes --bundle <name>` untuk non-interaktif; aman untuk EOF/non-TTY dan Ctrl+C.
6. `nebula install <server...> | --bundle <name> [--force] [--dry-run] [--config <path>]`
   - Safe merge (skip entry yang sudah ada kecuali `--force`), auto-backup `.bak`, deteksi placeholder, guard JSON rusak.
7. `nebula uninstall <server...> | --bundle <name> [--dry-run] [--config <path>]` (alias `remove`, `rm`)
   - Hapus entry terpilih, backup `.bak`, laporkan server yang memang belum terpasang.
8. `nebula install-skill <name...> [--force] [--dry-run] [--skills-dir <path>]`
9. `nebula status [--json] [--config <path>]` (alias `audit`)
   - Ringkasan server terpasang, status `ready` / `needs values` / `custom`, placeholder tersisa, cakupan bundle.
10. `nebula validate [--json] [--repo-only] [--config <path>]`
    - Validasi repo (versi, katalog, contoh config + deteksi pola secret, integritas bundle) dan config target. Ringkasan `pass/fail/skip/warning`; config target eksplisit (`--config`) bersifat strict, sedangkan config default yang rusak hanya `WARN` (exit 0). `--repo-only` melewati pengecekan config target.
11. `nebula export --client <claude|cursor|vscode|codex> [--json] [--config <path>] [--out <path>]`
    - Ekspor ke format Claude/Cursor (`mcpServers`), VS Code (`servers` + `type`), Codex (TOML `[mcp_servers.*]`). Dengan `--json`, stdout berupa envelope `{ client, format, servers, out, content }`.
12. `nebula diff [--json] [--config <path>]`
    - Bandingkan entry config target vs template: `unchanged`, `modified` (dengan `changedFields`), `missing-in-template`, `missing-in-config`, plus placeholder kosong. Exit 0 meski ada perbedaan; error hanya bila config target rusak/tidak ada.
13. `nebula update [server...] [--bundle <name> | --all] [--apply] [--force] [--dry-run] [--json] [--config <path>]`
    - Preview entry terpasang yang ketinggalan dari template (tanpa `--apply` tidak menulis apa pun); `--apply` menulis dengan backup `.bak`; nilai placeholder terisi & key tambahan pengguna dipertahankan kecuali `--force`. `--json` mengeluarkan `{ configPath, applied, backup, changes: [{ id, changedFields, preserved?, status }], unchanged, notInstalled }`.
14. `nebula doctor [--json] [--config <path>]`
15. `nebula version` / `-v, --version`

> Semua perintah read-only/report (`list`, `search`, `bundles`, `skills`, `status`, `validate`, `diff`, `update`, `export`, `doctor`) mendukung `--json` dengan stdout JSON bersih (error tetap ke stderr, exit non-zero). Output teks memakai warna ANSI saat TTY; `NO_COLOR=1` mematikan, `FORCE_COLOR=1` memaksa warna non-TTY.

### Resolusi Path Default & Environment Variable
- **Config MCP default:** `NEBULA_MCP_CONFIG` → fallback `AG_MCP_CONFIG` → `~/.gemini/config/mcp_config.json`
- **Direktori Skills default:** `NEBULA_SKILLS_DIR` → fallback `AG_SKILLS_DIR` → `~/.gemini/config/skills`

### Celah & Kendala yang Diketahui
- **Belum ada CI & validasi dokumentasi:** jumlah server/bundle di README/CATALOG belum dicek otomatis; belum ada GitHub Actions; belum ada `CHANGELOG.md`/`CONTRIBUTING.md` (rencana v1.3.0).
- **Cakupan test masih terbatas:** 16 test lulus, belum menguji validasi dokumen (direncanakan v1.3.0).
- **Katalog/skill masih bisa diperluas:** 39 server, 7 bundle, 2 skill; dibutuhkan proses kontribusi yang tervalidasi.
- *(Selesai di v1.1.0)* `init`, `--json` untuk seluruh perintah report, pemisahan semantik `validate`, dan output berwarna ramah `NO_COLOR`/`FORCE_COLOR` sudah diimplementasikan dan dites.

---

## 4. Rencana Pengembangan (Roadmap)

### Fase 1 — v1.1.0: CLI UX & Otomasi ✅ SELESAI
**Tujuan:** Mempermudah pengguna baru dan membuat CLI ramah skrip/CI.
**Status fase:** seluruh sub-fitur (1.1–1.4) selesai dan dites; sisa hanya menaikkan nomor versi paket + badge saat rilis.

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
  - [x] Semua perintah di atas menghasilkan JSON yang bisa di-`JSON.parse`.
  - [x] Perilaku default (tanpa `--json`) tidak berubah.
- **Status:** ✅ Selesai (v1.1.0) — `list`, `search`, `bundles`, `skills`, `status`, `validate`, `doctor`, dan `export` (envelope `{ client, format, servers, out, content }`).

#### 1.3 Perbaikan Semantik `validate`
- Pisahkan validasi menjadi:
  - **Repo validation** (selalu jalan): versi, katalog, example config, bundles, sinkronisasi dokumen (lihat 3.1).
  - **Target config validation** (jalan bila `--config` diberikan atau file default ada).
- Tambahkan `--repo-only` untuk melewati config target, dan pertahankan exit code non-zero bila ada `FAIL`.
- Tampilkan ringkasan jelas (`N pass, M fail, K skip, K warning`) serta dukung `--json`.
- **Status:** ✅ Selesai (v1.1.0) — `--repo-only`, ringkasan `pass/fail/skip/warning`, config default rusak = `WARN` (exit 0), `--config` eksplisit tetap strict. Bagian `--json` dikerjakan di 1.2.

#### 1.4 Output Ramah Terminal
- Warna ANSI opsional untuk status `PASS/FAIL/SKIP/WARN`, status `ready/needs values/custom`, dan pesan error.
- Hormati `NO_COLOR=1` dan non-TTY (tanpa escape code saat dipipe).
- Dukung `FORCE_COLOR=1` untuk memaksa warna pada output non-TTY (berguna untuk demo/log); `NO_COLOR` selalu menang.
- Mode `--json` tidak pernah menyisipkan kode ANSI.
- Tanpa dependency eksternal.
- **Status:** ✅ Selesai (v1.1.0) — diuji via test warna (TTY/`FORCE_COLOR`/`NO_COLOR`).

---

### Fase 2 — v1.2.0: Siklus Hidup Config & Dukungan Client ✅ SELESAI (dirilis)
**Tujuan:** Memudahkan config yang sudah berjalan tetap sinkron dengan template dan makin banyak client.

#### 2.1 `nebula update [server... | --all]`
- Membandingkan entry di config target dengan `mcp_config.example.json` dan menampilkan diff ringkas (field berubah).
- Mode default: hanya menampilkan entry yang berbeda/ketinggalan; `--apply` menulis pembaruan untuk entry yang dipilih dengan backup `.bak`.
- Tidak menimpa nilai placeholder yang sudah diisi pengguna kecuali `--force`.
- Acceptance criteria:
  - [x] Tanpa `--apply` tidak mengubah file apa pun.
  - [x] `--apply` membuat backup `.bak` dan mempertahankan nilai terisi (API key/placeholder yang sudah diganti) kecuali `--force`.
  - [x] Mendukung `--bundle <name>` dan `--json` untuk ringkasan perubahan.
- **Status:** ✅ Selesai (v1.2.0) — default memilih server terpasang; `--all` mencakup semua template (melaporkan `notInstalled`); entri yang hanya berbeda karena placeholder terisi dianggap sudah sinkron kecuali `--force`; merge mempertahankan nilai terisi (termasuk di dalam array `args`) dan key tambahan pengguna.

#### 2.2 `nebula diff [--config <path>]`
- Menampilkan perbedaan entry config target vs template: `unchanged`, `modified`, `missing-in-template`, `missing-in-config`, dan placeholder yang belum diisi.
- Acceptance criteria:
  - [x] Output teks ringkas per server + ringkasan jumlah tiap status.
  - [x] `--json` mengeluarkan daftar terstruktur `{ id, status, changedFields? }`.
  - [x] Exit code 0 meski ada perbedaan; error hanya untuk config target rusak.
- **Status:** ✅ Selesai (v1.2.0) — `placeholders` disertakan per entry bila ada; config tidak ada/rusak = exit non-zero.

#### 2.3 Perluasan `export`
- Dukung `--all` atau `--out-dir <dir>` untuk menghasilkan file untuk semua client sekaligus (`claude`, `cursor`, `vscode`, `codex`).
- Validasi client alias dan dokumentasi lokasi default tiap client di README.
- (Opsional) `export --client vscode --inputs` untuk menghasilkan blok `inputs` VS Code bagi placeholder sensitif.
- Acceptance criteria:
  - [x] `--out-dir` menulis file terpisah per client dengan nama yang terdokumentasi (mis. `claude.json`, `cursor.json`, `vscode.json`, `codex.toml`).
  - [x] `--json` tetap mengembalikan envelope/daftar hasil yang bisa diparse (termasuk mode `--out-dir`/`--all`).
  - [x] Tidak menimpa file di luar direktori output yang dituju.
- **Status:** ✅ Selesai (v1.2.0) — `--all --out-dir <dir>`, `--out-dir <dir>` tanpa `--client` = semua client, `--client <c> --out-dir <dir>` untuk satu client; path dijaga tetap di dalam `out-dir` + menolak overwrite symlink; `--inputs` (VS Code) mengubah placeholder sensitif menjadi `${input:...}` + `inputs: [{ type: "promptString", ... }]`. Nama file & lokasi default tiap client terdokumentasi di README (ID/EN).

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
| **v1.1.0** | `init`, `--json`, validate terpisah, output terminal | P0 | ✅ Selesai — semua acceptance criteria Fase 1 terpenuhi, 13 test lulus, README ID/EN + PRD diperbarui *(tinggal bump versi paket/badge saat rilis)* |
| **v1.2.0** | `update`, `diff`, perluasan `export` | P1 | ✅ Dirilis — versi `1.2.0` + badge README sinkron, 16 test lulus, `validate` lulus |
| **v1.3.0** | Validasi dokumen, konten baru, CI & rilis | P1/P2 | CI hijau di Node 20/22/24, `validate` cek dokumen, CHANGELOG/CONTRIBUTING ada |

**Urutan eksekusi berikutnya (v1.2.0):** 2.2 `diff` → 2.1 `update` → 2.3 `export --all/--out-dir` → (opsional) 2.4 `doctor --verbose` → lanjut 3.1/3.4 (validasi dokumen + CI) → 3.2/3.3 (konten & skill baru).

---

## 7. Di Luar Cakupan (Sementara)
- GUI/web app atau TUI full-screen berbasis library eksternal.
- Instalasi otomatis dependency runtime (`python`, `uvx`, `ffmpeg`, dsb.) — `doctor` hanya melaporkan status.
- Sinkronisasi otomatis API key ke secret manager.
- Publikasi ke npm registry (tetap distribusi via GitHub/npx sampai ada keputusan rilis).

---

## 8. Pertanyaan Terbuka
- *(Terjawab di v1.1.0)* Apakah `validate` default harus selalu mengecek config lokal (dan gagal bila rusak) atau cukup warning kecuali `--config` diberikan? → Diputuskan: pisahkan `--repo-only`; default tetap cek config bila ada, config default rusak = `WARN` (exit 0), `--config` eksplisit = strict (exit 1 bila gagal).
- Format TOML Codex: apakah perlu dukungan `bearer_token_env_var` untuk menghindari token literal di file?
- Apakah `init` perlu mendukung pemilihan client target (Antigravity/Claude/Cursor/VS Code/Codex) sekaligus ekspor?
- Kriteria kontribusi minimum untuk server baru (misal wajib open-source, ada maintenance, tidak butuh akun berbayar).

---

## 9. Checklist Rilis Berikutnya (Template)

Untuk rilis **v1.1.0** (fitur selesai, tinggal rilis):
- [x] Naikkan versi `1.1.0` di `package.json`, `catalog.json`, `bundles.json`, badge `README*.md`.
- [x] Perbarui test yang meng-hardcode `1.0.0` (version/validate/doctor assertions).
- [x] Jalankan ulang `node --test` dan `node bin/cli.js validate --repo-only`.

Untuk rilis **v1.2.0**:
- [x] Naikkan versi `1.2.0` di `package.json`, `catalog.json`, `bundles.json`, badge `README*.md`.
- [x] Perbarui test yang meng-hardcode versi (version/doctor assertions).
- [x] Jalankan ulang `node --test` (16/16) dan `node bin/cli.js validate --repo-only`.

Sebelum menaikkan versi & publish milestone berikutnya:
- [ ] Semua fitur milestone punya test dan `node --test` lulus 100%.
- [ ] `node bin/cli.js validate --repo-only` lulus.
- [ ] Versi di `package.json`, `catalog.json`, `bundles.json`, dan badge `README*.md` sinkron.
- [ ] `README.md`, `README.en.md`, `CATALOG.md`, `prd.md`, `CHANGELOG.md` diperbarui.
- [ ] Audit `mcp_config.example.json` bebas credential asli/path pribadi.
- [ ] `npm pack --dry-run` memuat file yang benar (tanpa test/secret).
- [ ] Uji manual perintah baru di Node 20+ (dan non-TTY/`NO_COLOR=1`).
