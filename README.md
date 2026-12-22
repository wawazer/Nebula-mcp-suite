<div align="center">

<img src="./assets/banner.svg" alt="Nebula MCP Suite" width="860" />

# Nebula MCP Suite

**45 MCP server terkurasi, 8 bundle terarah, dan 3 skill agent untuk Google Antigravity — lengkap dengan CLI installer zero-dependency.**

Pasang hanya MCP yang benar-benar dibutuhkan proyekmu per nama atau bundle, supaya RAM dan context window AI tetap ringan.

**Bahasa Indonesia** · [English](README.en.md)

[![Version](https://img.shields.io/badge/version-1.3.0-7C3AED?style=flat-square)](package.json)
[![MCP Servers](https://img.shields.io/badge/MCP%20Servers-45-4285F4?style=flat-square)](CATALOG.md)
[![Curated Bundles](https://img.shields.io/badge/Bundles-8-34A853?style=flat-square)](#curated-bundles)
[![Bundled Skills](https://img.shields.io/badge/Bundled%20Skills-3-FF5A1F?style=flat-square)](#struktur-repository)
[![Node.js >= 20](https://img.shields.io/badge/node-%E2%89%A5%2020-brightgreen?style=flat-square)](package.json)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-blue?style=flat-square)](package.json)
[![License: MIT](https://img.shields.io/badge/license-MIT-FBBC05?style=flat-square)](LICENSE)

[Quick Start](#quick-start) · [Bundles & Katalog](#bundles--katalog) · [CLI Reference](#cli-reference) · [Lokasi Config](#lokasi-config-mcp) · [Plugin & Skills](#plugin--skills-rekomendasi) · [Struktur Repo](#struktur-repository) · [Keamanan](SECURITY.md)

</div>

---

> **Pasang secara strategis:** Setiap MCP server yang aktif akan mendaftarkan skema tool-nya ke agent di awal sesi. Terlalu banyak MCP sekaligus bikin penggunaan RAM dan token baseline membengkak. Pilih **1 bundle (3–7 server)** atau beberapa server spesifik sesuai kerjaanmu sekarang.

> **Keamanan:** [`mcp_config.example.json`](./mcp_config.example.json) di repo ini **100% bersih dari API key, token, maupun path pribadi**. Jangan pernah commit `mcp_config.json` asli milikmu ke GitHub. Lihat [`SECURITY.md`](./SECURITY.md).

## Overview

**Nebula MCP Suite** adalah katalog kurasi **45 MCP Server**, **8 Bundles**, **3 Skill bawaan (`/nebula-motion`, `/nebula-image-first-ui`, & `/nebula-security-audit`)**, dan **31+ Plugin/Skill** yang dipakai sehari-hari di **Google Antigravity** (kompatibel juga untuk Claude Code, Cursor, Codex, dan MCP client standar lainnya).

Nebula menyediakan:

- **Katalog terstruktur (`CATALOG.md` & `catalog.json`)** — penjelasan fungsi tiap MCP dalam Bahasa Indonesia biar pemula langsung paham kegunaannya.
- **8 Curated Bundles (`bundles.json`)** — paket siap pakai per kebutuhan (_ngoding, desain UI/Figma, 3D, konten video, motion graphic viral, debugging web, database, dan dokumentasi/basis pengetahuan_).
- **3 Skill bawaan:**
  - `skills/nebula-motion/SKILL.md` (`/nebula-motion`) — panduan workflow & aturan motion craft untuk bikin video animasi, kinetic typography, caption dinamis per kata, dan infografis bento-grid langsung dari AI agent tanpa After Effects/CapCut.
  - `skills/nebula-image-first-ui/SKILL.md` (`/nebula-image-first-ui`) — pola workflow UI _image-first_ (tentukan arah visual → generate/kunci gambar UI → implementasi kode nyata 1:1 → screenshot & perbaiki selisih visual) secara gratis tanpa MCP berbayar.
  - `skills/nebula-security-audit/SKILL.md` (`/nebula-security-audit`) — alur audit keamanan aman: scan secret & riwayat git, review dependency/supply-chain, SAST via `semgrep`, triage isu via `sentry`, audit config MCP, lalu perbaiki dan verifikasi.
- **CLI Installer (`bin/cli.js`, command `nebula`)** — wizard `init` (pilih bundle atau server per kategori, opsi pasang skill), cari & cek lingkungan (`doctor`), install/hapus MCP per nama/bundle di `mcp_config.json` (backup otomatis `.bak`), cek status & placeholder (`status`), validasi data (`validate`), ekspor ke Claude/Cursor/VS Code/Codex (`export`), ukur biaya context window tiap server (`measure`), install skill via `install-skill`, plus output `--json` untuk otomasi dan warna terminal ramah `NO_COLOR`.

Contoh alur kerja setelah MCP & Skill terpasang:

- _"Baca desain Figma ini dan ubah ke komponen React + cek kontras warnanya"_ → memakai `figma`, `21st`, dan `antislop`
- _"Bikin UI dashboard dulu dalam bentuk gambar target lalu implementasi 1:1 dan cek screenshot"_ → memakai `/nebula-image-first-ui` + `playwright` + `antislop`
- _"Bikin video animasi motion graphic 9:16 pakai `/nebula-motion` dengan caption dinamis dan infografis bento"_ → memakai skill `nebula-motion` + bundle `motion-video` (`ffmpeg-studio`, `lottie-creator`, `mcp-motion`) + `remotion-dev/skills`
- _"Bikin karakter + klip video dari Google Flow lalu gabung jadi 1 film"_ → memakai `flow`
- _"Cek memory leak dan Lighthouse score halaman lokal ini"_ → memakai `chrome-devtools` dan `playwright`
- _"Eksplorasi skema SQLite lokal lalu commit perubahan ke GitHub"_ → memakai `sqlite`, `git`, dan `github`

## Kenapa Nebula MCP Suite?

Katalog 45 server & 8 bundle yang dikembangkan dari fondasi starter pack referensi, dengan tooling yang jauh lebih lengkap:

- **Auto-detect & auto-config** — langsung pasang ke Antigravity, Claude Code, Claude Desktop, atau Cursor; `--client auto` untuk semua sekaligus.
- **Siklus hidup penuh** — `init` wizard, `update` (preservasi API key), `uninstall`, `status`, `diff`, `validate`.
- **Multi-client export** — Claude, Cursor, VS Code (`--inputs`), Codex (TOML).
- **Hemat context window** — `measure` mengukur jumlah tool + estimasi token skema tiap MCP server (stdio & HTTP/SSE) sebelum/sesudah dipasang, dengan guard `--budget`.
- **Siap otomasi & aman** — `--json`, backup `.bak`, guard JSON rusak/symlink, validasi sinkronisasi dokumentasi & skill, 26 test otomatis.

## Quick Start

Butuh **Node.js 20+** (tanpa `npm install`, nol dependency eksternal). CLI **otomatis mendeteksi** config Antigravity, Claude Code, Claude Desktop, dan Cursor — tidak perlu clone maupun memilih path config.

### Opsi tercepat — satu baris

**Linux / macOS / WSL / Git Bash:**

```bash
curl -fsSL https://raw.githubusercontent.com/wawazer/Nebula-mcp-suite/main/install.sh | bash
```

**Windows PowerShell:**

```powershell
irm https://raw.githubusercontent.com/wawazer/Nebula-mcp-suite/main/install.ps1 | iex
```

Perintah di atas mengecek Node.js 20+, menjalankan wizard `init`, dan langsung memasang ke client yang terdeteksi. Untuk mode non-interaktif (MCP + skill sekaligus):

```bash
curl -fsSL https://raw.githubusercontent.com/wawazer/Nebula-mcp-suite/main/install.sh | bash -s -- --yes --bundle core-dev --client auto --with-skills
```

**Khusus pengguna Ubuntu / Debian (fresh install):**

Jika `curl` atau `Node.js 20+` belum terpasang, pasang `curl` terlebih dahulu (atau gunakan `wget`), lalu jalankan installer — `install.sh` otomatis mendeteksi Ubuntu/Debian dan menawarkan instalasi Node.js 20 LTS via `apt` (NodeSource):

```bash
sudo apt-get update && sudo apt-get install -y curl
curl -fsSL https://raw.githubusercontent.com/wawazer/Nebula-mcp-suite/main/install.sh | bash
```

Jika belum ada `curl`, bisa juga langsung via `wget`:

```bash
wget -qO- https://raw.githubusercontent.com/wawazer/Nebula-mcp-suite/main/install.sh | bash
```

> Untuk mode non-interaktif penuh di Ubuntu termasuk auto-install Node.js 20+, tambahkan `NEBULA_INSTALL_NODE=1` sebelum `bash`.

### Opsi npx (tanpa clone)

```bash
# Wizard interaktif (auto-detect client):
npx -y github:wawazer/Nebula-mcp-suite init

# Langsung pasang bundle (plus skill sekaligus dengan --with-skills):
npx -y github:wawazer/Nebula-mcp-suite install --bundle core-dev --with-skills

# Lihat client & lokasi config yang terdeteksi:
npx -y github:wawazer/Nebula-mcp-suite detect

# Pasang ke semua client yang terdeteksi sekaligus:
npx -y github:wawazer/Nebula-mcp-suite install --bundle core-dev --client auto --with-skills

# Target client tertentu (tanpa perlu tahu path-nya):
npx -y github:wawazer/Nebula-mcp-suite install --bundle core-dev --client cursor
```

Urutan auto-detect: override ENV (`NEBULA_MCP_CONFIG`) → config client yang sudah ada (Antigravity → Claude Code → Claude Desktop → Cursor) → folder client yang terdeteksi → default Antigravity.

Setelah menjalankan `install`:

1. Jika CLI menampilkan daftar placeholder (misalnya `<YOUR_GITHUB_PAT>` atau `<PATH_TO_ALLOWED_WORKSPACE_DIR>`), buka file config yang disebutkan dan isi nilai milikmu sendiri.
2. Restart client atau reload MCP server dari **Additional Options (...) → MCP Servers / Customizations**.

## Bundles & Katalog

### Curated Bundles

Bundle berisi 3–7 server pilihan agar kamu langsung produktif tanpa bikin agent keberatan:

| Bundle           | Server | Fokus & Isi                                                                                                                                    |
| ---------------- | :----: | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `core-dev`       |   7    | Esensial ngoding harian: `git`, `github`, `filesystem`, `context7`, `fetch`, `memory`, `sequential-thinking`                                   |
| `design-ui`      |   5    | Desainer & frontend: `figma`, `cursor-talk-to-figma`, `21st`, `antislop`, `playwright`                                                         |
| `3d-creative`    |   3    | Kreator 3D & WebGL: `blender`, `3dsmax`, `threejs`                                                                                             |
| `content-video`  |   5    | Video AI & dokumen: `flow`, `youtube-transcript`, `docx`, `excel`, `fetch`                                                                     |
| `motion-video`   |   7    | Video animasi & motion graphic tanpa After Effects: `ffmpeg-studio`, `ffmpeg`, `lottie-creator`, `mcp-motion`, `21st`, `threejs`, `playwright` |
| `web-debug`      |   5    | Testing, audit, & riset web: `playwright`, `chrome-devtools`, `browser-mcp`, `fetch`, `duckduckgo`                                             |
| `data-db`        |   5    | Database & spreadsheet: `sqlite`, `dbhub`, `excel`, `filesystem`, `time`                                                                       |
| `docs-knowledge` |   5    | Dokumentasi & basis pengetahuan: `notion`, `markitdown`, `fetch`, `memory`, `context7`                                                         |

### Motion Graphics & Video Animasi

Khusus buat bikin video **kinetic typography, dynamic captions (TikTok/Reels/Shorts), bento-grid infographic, dan explainer 2D/3D** langsung dari Antigravity tanpa After Effects/CapCut:

```bash
# 1. Pasang bundle MCP animasi & editing video + skill sekaligus
node bin/cli.js install --bundle motion-video --with-skills
# (Atau pasang skill tertentu saja ke global skills ~/.gemini/config/skills)
node bin/cli.js install-skill nebula-motion
# (Atau per proyek ke .agents/skills dengan --skills-dir .agents/skills)

# 3. Opsional untuk video animasi React (Remotion):
npx skills add remotion-dev/skills

# 4. Alternatif explainer HTML/GSAP/Three.js + export MP4 (plugin Antigravity):
# Pasang `bang-motion` (https://github.com/bangtutorial/bang-motion)
```

#### Contoh Prompt Siap Pakai (Tinggal Copas)

- **Video Reels / TikTok Kinetic Typography & Bento Infographic (`9:16`):**
  > _"Pakai `/nebula-motion` (atau `bang-motion`), bikin video vertikal `1080x1920` durasi 20 detik membahas 3 tips AI coding: scene pembuka kinetic typography, bento-grid infographic dengan angka animasi, safe-zone caption TikTok, lalu export MP4 `H.264 + yuv420p`."_
- **Auto-Caption & Rapikan Klip Video (`ffmpeg-studio` + `ffmpeg`):**
  > _"Potong bagian diam di `raw.mp4`, format jadi vertikal `9:16` buat TikTok/Reels, kasih auto-caption dinamis per kata, lalu export siap upload."_
- **Figma ke Kode + Cek Aksesibilitas (`figma` + `21st` + `antislop` + `ui-ux-designer`):**
  > _"Baca frame Figma ini, buat komponen React-nya, pastikan kontras teks lolos WCAG AA, lalu verifikasi tampilannya lewat Playwright."_

### Kategori MCP (`45` Server)

| Kategori                                         | Jumlah | Contoh Server                                                                                                                                                           |
| ------------------------------------------------ | :----: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `design-ui` — Desain, UI/UX & Frontend           |   5    | `21st`, `figma`, `cursor-talk-to-figma`, `figcraft`, `antislop`                                                                                                         |
| `3d-game` — 3D, Animasi & Game                   |   7    | `blender`, `3dsmax`, `threejs`, `manim`, `mcp-motion`, `lottie-creator`, `lottiefiles`                                                                                  |
| `content-docs` — Konten, Video & Dokumen         |   8    | `flow`, `ffmpeg-studio`, `ffmpeg`, `youtube-transcript`, `docx`, `excel`, `markitdown`, `notion`                                                                        |
| `browser-research` — Browser, Scraping & Riset   |   10   | `playwright`, `puppeteer`, `browser-mcp`, `chrome-devtools`, `fetch`, `firecrawl`, `duckduckgo`, `arxiv`, `context7`, `tavily`                                          |
| `dev-cloud` — Coding, Database, Cloud & Utilitas |   15   | `git`, `github`, `filesystem`, `sqlite`, `dbhub`, `replit`, `cloudflare`, `memory`, `sequential-thinking`, `time`, `omp`, `omp-worker`, `semgrep`, `sentry`, `supabase` |

Lihat tabel lengkap penjelasan & cara install semua 45 server di **[CATALOG.md](./CATALOG.md)**, atau lihat template JSON mentahnya di **[mcp_config.example.json](./mcp_config.example.json)**.

## CLI Reference

Jalankan lewat `node bin/cli.js <command>` (atau `npx github:wawazer/Nebula-mcp-suite <command>`):

| Perintah                  | Fungsi                                                                                                                                                                 | Opsi                                                                                                                                                                                      |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `detect`                  | Deteksi client & lokasi config MCP yang tersedia (Antigravity/Claude/Cursor)                                                                                           | `--json`                                                                                                                                                                                  |
| `list`                    | Tampilkan semua MCP server di katalog                                                                                                                                  | `-c, --category <id>`, `--json`                                                                                                                                                           |
| `search <query>`          | Cari MCP berdasarkan nama, fungsi, atau tag                                                                                                                            | `--json`                                                                                                                                                                                  |
| `bundles`                 | Tampilkan semua paket bundle kurasi                                                                                                                                    | `--json`                                                                                                                                                                                  |
| `skills`                  | Tampilkan daftar skill bawaan di repo ini                                                                                                                              | `--json`                                                                                                                                                                                  |
| `init`                    | Wizard interaktif: pilih bundle/server per kategori, opsi pasang skill, ringkasan & konfirmasi                                                                         | `--bundle <name>`, `-y, --yes`, `--dry-run`, `--with-skills`, `--client <antigravity\|claude-code\|claude-desktop\|claude\|cursor\|auto>`, `--config <path>`, `--skills-dir <path>`       |
| `install [server...]`     | Gabungkan MCP terpilih ke config client (auto-detect; otomatis backup `.bak`)                                                                                          | `-b, --bundle <name>`, `-f, --force`, `--dry-run`, `--with-skills`, `--client <antigravity\|claude-code\|claude-desktop\|claude\|cursor\|auto>`, `--config <path>`, `--skills-dir <path>` |
| `update [server...]`      | Sinkronkan entry terpasang dengan template terbaru (preview default; `--apply` menulis dengan backup `.bak`; nilai placeholder terisi dipertahankan kecuali `--force`) | `-b, --bundle <name>`, `--all`, `--apply`, `-f, --force`, `--dry-run`, `--json`, `--config <path>`                                                                                        |
| `uninstall [server...]`   | Hapus MCP terpilih dari `mcp_config.json` (otomatis backup `.bak`)                                                                                                     | `-b, --bundle <name>`, `--dry-run`, `--config <path>`                                                                                                                                     |
| `install-skill <name...>` | Salin skill dari repo ini ke folder skills Antigravity                                                                                                                 | `-f, --force`, `--dry-run`, `--skills-dir <path>`                                                                                                                                         |
| `status`                  | Ringkasan server terpasang, placeholder tersisa, entry custom, dan cakupan bundle                                                                                      | `--json`, `--config <path>`                                                                                                                                                               |
| `validate`                | Validasi sinkronisasi katalog/bundle/example, dokumentasi (README/CATALOG), frontmatter skill, + file config target                                                    | `--json`, `--repo-only`, `--config <path>`                                                                                                                                                |
| `diff`                    | Bandingkan entry config target vs template (`unchanged`, `modified`, `missing-in-template`, `missing-in-config`, placeholder kosong)                                   | `--json`, `--config <path>`                                                                                                                                                               |
| `export`                  | Ekspor config ke format Claude/Cursor (`mcpServers`), VS Code (`servers`), atau Codex (TOML)                                                                           | `--client <claude\|cursor\|vscode\|codex>`, `--all`, `--out-dir <dir>`, `--inputs` (VS Code), `--json`, `--config <path>`, `-o, --out <path>`                                             |
| `measure [server...]`     | Ukur jumlah tool + estimasi token skema tiap MCP server via handshake MCP (`initialize` → `tools/list`), dukung stdio & HTTP/SSE; placeholder dilewati                 | `-b, --bundle <name>`, `--budget <tokens>` (exit 2 bila terlampaui), `--timeout <ms>` (default 15000), `--json`, `--config <path>`                                                        |
| `doctor`                  | Cek versi `node`, `npx`, `python`, `uvx`, `git`, `ffmpeg`, dan status config                                                                                           | `--json`, `--config <path>`                                                                                                                                                               |
| `version`                 | Tampilkan versi Nebula MCP Suite                                                                                                                                       | `-v, --version`                                                                                                                                                                           |

### Contoh Pemakaian

```bash
# Cari MCP untuk 3D atau Figma
node bin/cli.js search 3d
node bin/cli.js list --category design-ui

# Cek simulasi dulu tanpa mengubah file asli
node bin/cli.js install --bundle design-ui --dry-run

# Install beberapa server spesifik saja
node bin/cli.js install context7 playwright sqlite

# Auto-detect tanpa --config, atau target client tertentu
node bin/cli.js detect
node bin/cli.js install --bundle core-dev
node bin/cli.js install --bundle core-dev --with-skills
node bin/cli.js install --bundle core-dev --client auto --with-skills
node bin/cli.js install --bundle core-dev --client cursor

# Targetkan file config kustom (misalnya Claude Desktop / Cursor)
node bin/cli.js install --bundle core-dev --config ./my-mcp-config.json

# Cek status & placeholder yang belum diisi, lalu validasi data repo
node bin/cli.js status
node bin/cli.js validate
node bin/cli.js validate --repo-only

# Lihat perbedaan config terhadap template (termasuk field yang berubah)
node bin/cli.js diff
node bin/cli.js diff --json

# Terapkan pembaruan template ke entry terpasang (backup `.bak`, nilai terisi aman)
node bin/cli.js update
node bin/cli.js update --apply
node bin/cli.js update --bundle core-dev --json
node bin/cli.js update figma --force --apply

# Wizard interaktif (atau non-interaktif dengan --yes)
node bin/cli.js init
node bin/cli.js init --yes --bundle 3d-creative --dry-run

# Output JSON untuk scripting/otomasi
node bin/cli.js list --category design-ui --json
node bin/cli.js status --json
node bin/cli.js validate --json --repo-only

# Ekspor config yang sama ke client lain
node bin/cli.js export --client vscode --out ./.vscode/mcp.json
node bin/cli.js export --client codex --out ~/.codex/config.toml

# Ekspor semua client sekaligus ke satu direktori (claude.json, cursor.json, vscode.json, codex.toml)
node bin/cli.js export --all --out-dir ./exported
node bin/cli.js export --all --out-dir ./exported --json

# VS Code: ubah placeholder sensitif menjadi promptString inputs (${input:...})
node bin/cli.js export --client vscode --inputs --out ./.vscode/mcp.json

# Hapus server atau bundle yang tidak dipakai (backup `.bak` tetap dibuat)
node bin/cli.js uninstall playwright
node bin/cli.js uninstall --bundle motion-video --dry-run

# Ukur biaya context window server terpasang / preview bundle / batas budget
node bin/cli.js measure
node bin/cli.js measure --bundle core-dev
node bin/cli.js measure figma github --json --budget 20000
```

> **Perilaku aman:** Secara default `install` **melewati (skip)** server yang sudah ada di `mcp_config.json` agar API key kamu tidak ketimpa. Pakai `--force` hanya jika ingin menimpa entry tertentu.

> **Warna terminal:** Status `PASS/FAIL/SKIP/WARN`, `ready/needs values/custom`, dan pesan error otomatis berwarna saat stdout berupa TTY. Set `NO_COLOR=1` untuk mematikan warna, atau `FORCE_COLOR=1` untuk memaksa warna pada output non-TTY. Mode `--json` selalu mengeluarkan JSON bersih tanpa kode warna.

### Context Budget (`nebula measure`)

`nebula measure` menjalankan handshake MCP (`initialize` → `notifications/initialized` → `tools/list`, termasuk pagination `nextCursor`) ke tiap server terpilih, mendukung **stdio** dan **HTTP/SSE** (`mcp-session-id`), lalu melaporkan jumlah tool dan estimasi token skema (`± chars/4`). Server dengan placeholder `<UPPER_SNAKE>` tidak dijalankan (`needs-values`). `--bundle` memakai entry config bila terpasang atau template untuk preview. `--budget` membuat exit code **2** bila total estimasi melebihi budget. Tidak ada secret yang dicetak; proses anak selalu di-kill saat timeout.

```text
Measuring 2 server(s) from ~/.gemini/config/mcp_config.json (timeout 15000ms)...

  Server     Transport  Tools  Approx tokens  Status
  github     stdio      18     4,120          ok
  figma      stdio      -      -              needs-values

Total: 18 tools · ~4,120 tokens (estimasi ±, chars/4)
Top tools: github_create_issue (~320), github_list_pull_requests (~280), ...
  figma: needs values <YOUR_FIGMA_API_KEY>
Budget: 20,000 tokens — OK (21% terpakai)
```

### Mode `--json`

Semua perintah report mendukung `--json` (stdout hanya JSON valid, error ke stderr, exit code non-zero saat gagal):

| Perintah          | Bentuk JSON                                                                                                                                                                                                                                          |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `detect`          | `{ clients: [{ id, name, configPath, configExists, detected, format }], detected: [id], envOverride, activeTarget, source }`                                                                                                                         |
| `list` / `search` | Array objek server dari `catalog.json` (hasil kosong = `[]`)                                                                                                                                                                                         |
| `bundles`         | Objek `{ [namaBundle]: { description, servers } }`                                                                                                                                                                                                   |
| `skills`          | Array `{ name, description }`                                                                                                                                                                                                                        |
| `status`          | `{ configPath, exists, installed: [{ id, status, placeholders }], summary, placeholders, bundles }` — `status`: `ready` / `needs-values` / `custom`                                                                                                  |
| `validate`        | `{ ok, summary: { pass, fail, skip, warning }, checks: [{ name, status, message }] }` — `status`: `pass` / `fail` / `skip` / `warn`                                                                                                                  |
| `diff`            | Array `[{ id, status, changedFields?, placeholders? }]` — `status`: `unchanged` / `modified` / `missing-in-template` / `missing-in-config`                                                                                                           |
| `update`          | `{ configPath, applied, backup, changes: [{ id, changedFields, preserved?, status }], unchanged, notInstalled }` — `status`: `updated` / `would-update`                                                                                              |
| `doctor`          | `{ product, version, catalogServers, curatedBundles, bundledSkills, configPath, configExists, tools }`                                                                                                                                               |
| `export`          | Envelope `{ client, format, servers, out, content }`; mode `--all`/`--out-dir` mengembalikan array envelope (satu per client)                                                                                                                        |
| `measure`         | `{ configPath, budget, timeoutMs, totalTools, approxTokens, overBudget, servers: [{ id, transport, source, status, toolCount, schemaChars, approxTokens, tools?, placeholders?, error? }] }` — `status`: `ok` / `needs-values` / `timeout` / `error` |

## Lokasi Config MCP

| Client / Scope                         | Lokasi Default                                                                                                                                                                           |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Antigravity (Global — default CLI)** | `~/.gemini/config/mcp_config.json` (Windows: `C:\Users\<USER>\.gemini\config\mcp_config.json`)                                                                                           |
| **Override lewat ENV**                 | Set `NEBULA_MCP_CONFIG=/path/ke/mcp_config.json` (prioritas tertinggi di atas auto-detect)                                                                                               |
| **Claude Desktop**                     | macOS: `~/Library/Application Support/Claude/claude_desktop_config.json` · Windows: `%APPDATA%\Claude\claude_desktop_config.json` · Linux: `~/.config/Claude/claude_desktop_config.json` |
| **Claude Code**                        | User scope: `~/.claude.json` · Project: `.mcp.json`                                                                                                                                      |
| **Cursor**                             | Global: `~/.cursor/mcp.json` · Project: `.cursor/mcp.json`                                                                                                                               |
| **VS Code**                            | Workspace: `.vscode/mcp.json` · User: jalankan _MCP: Open User Configuration_ dari Command Palette                                                                                       |
| **Codex**                              | `~/.codex/config.toml`                                                                                                                                                                   |

> **Auto-detect & auto-config:** perintah `init`, `install`, `status`, `diff`, `validate`, `update`, `uninstall`, `export`, `measure`, dan `doctor` otomatis memakai config client yang terdeteksi bila `--config` tidak diberikan. Pakai `--client auto` pada `init`/`install` untuk menulis ke semua client yang terdeteksi, atau `--client <nama>` untuk memilih satu client. Nama client: `antigravity`, `claude-code`, `claude-desktop`, `claude` (Claude Code/Desktop terdeteksi), `cursor`.

> Ekspor multi-client `node bin/cli.js export --all --out-dir <dir>` menulis nama file tetap: `claude.json`, `cursor.json`, `vscode.json`, `codex.toml`. Ekspor menolak menimpa symlink atau menulis di luar direktori output. Untuk Claude/Cursor, file berisi `mcpServers` (Claude Desktop/Codex bisa langsung memakai isinya; untuk Claude Code/Cursor salin/merge entry sesuai lokasi di atas).

> Skill juga bisa diarahkan lewat `NEBULA_SKILLS_DIR`. Nama variabel lama `AG_MCP_CONFIG` / `AG_SKILLS_DIR` masih dibaca sebagai fallback.

## Plugin & Skills Rekomendasi

Selain MCP server, plugin berikut bisa langsung dicari dan dipasang lewat **Antigravity Marketplace**:

- **Desain & Media:** `canva`, `meshy`, `ui-ux-pro-max`, `unslop`, `antislop`, `taste-skill`, `bang-motion`, `sprite-gen`, `figcraft`, `remotion-dev/skills` _(video animasi via React/Remotion: `npx skills add remotion-dev/skills`)_
- **Coding & Workflow:** `vibe-coding-workflow`, `ponytail`, `modern-web-guidance-plugin`, `chrome-devtools-plugin`, `flutter`, `android-cli-plugin`, `zapier`
- **Cloud, Backend & AI:** `vercel-plugin`, `supabase`, `firebase`, `cloudflare`, `cloudflare-security-audit`, `railway`, `gemini-api`, `google-antigravity-sdk`, `data-agent-kit-plugin`, `google_maps_platform`
- **Riset & Sains _(opsional)_:** `scientific-literature`, `chemistry`, `genomics`, `structural-biology`, `science-overview`
- **Community Skills & Accelerator Plugins:**
  - `agy-fast` _([INK-Q/agy-fast](https://github.com/INK-Q/agy-fast))_ — plugin akselerator lokal Antigravity (MIT) untuk memangkas jumlah turn LLM, latensi, dan kuota token via batch search/outline/edits/checks (`npx -y agy-fast install`)
  - `uizze/uizze` _([uizze/uizze](https://github.com/uizze/uizze))_ — skill UI/UX open-source gratis (`npx skills@latest add uizze/uizze`); server MCP host-nya berbayar, sedangkan skill dan bundled `/nebula-image-first-ui` berjalan gratis secara lokal
  - `bang-motion` _([bangtutorial/bang-motion](https://github.com/bangtutorial/bang-motion))_ — motion graphic web/GSAP/Three.js & explainer export MP4
  - `remotion-dev/skills` _([remotion-dev/skills](https://github.com/remotion-dev/skills))_ — skill resmi video animasi React
  - `@rmyndharis/antigravity-skills` _([rmyndharis/antigravity-skills](https://github.com/rmyndharis/antigravity-skills))_ — 307 skill coding, arsitektur, UI/UX, DevOps & database _(ambil seperlunya via CLI karena tidak menyertakan skill video/motion)_:
    ```bash
    npx @rmyndharis/antigravity-skills install --bundle core-dev --global
    npx @rmyndharis/antigravity-skills install ui-ux-designer --global
    npx @rmyndharis/antigravity-skills install tailwind-design-system --global
    ```
  - `prompt-optimizer` _(YannJY02)_, `browser-harness` _([browser-use/browser-harness](https://github.com/browser-use/browser-harness))_

## Struktur Repository

```text
nebula-mcp-suite/
├─ assets/
│  ├─ banner.svg                      # Hero banner README
│  └─ nebula-mark.svg                 # Logo / mark Nebula
├─ install.sh                         # Installer satu baris Linux/macOS/WSL/Git Bash
├─ install.ps1                        # Installer satu baris Windows PowerShell
├─ bin/cli.js                         # CLI installer zero-dependency (`nebula`)
├─ skills/nebula-motion/SKILL.md      # Skill workflow video animasi & motion graphics
├─ skills/nebula-image-first-ui/SKILL.md # Skill workflow image-first UI (gratis lokal)
├─ skills/nebula-security-audit/SKILL.md # Skill workflow audit keamanan aman (secret, SAST, config)
├─ tests/cli.test.js                  # Test otomatis CLI berbasis `node:test`
├─ tests/measure.test.js              # Test otomatis `nebula measure` (stdio/HTTP/SSE/budget)
├─ bundles.json                       # 8 paket kurasi MCP per kebutuhan
├─ catalog.json                       # Indeks metadata 45 MCP server
├─ CATALOG.md                         # Dokumentasi lengkap seluruh MCP server
├─ mcp_config.example.json            # Single source of truth template config bersih
├─ SECURITY.md                        # Panduan keamanan API key & token
├─ package.json                       # Metadata & entrypoint CLI (`nebula`)
├─ .gitignore                         # Proteksi agar file secret tidak pernah ter-commit
├─ LICENSE                            # Lisensi MIT (dengan atribusi proyek asal)
├─ README.md                          # Panduan utama (Bahasa Indonesia)
└─ README.en.md                       # Panduan utama (English)
```

## Perkembangan Proyek

**Versi saat ini: `1.4.0` (22 Desember 2026)**

- **v1.1.0** ✅ — `init` wizard, output `--json` untuk perintah report/export, pemisahan semantik `validate`, dan output terminal ramah `NO_COLOR`/`FORCE_COLOR`.
- **v1.2.0** ✅ — `update` (preservasi API key/path), `diff`, dan perluasan `export` (`--all`, `--out-dir`, `--inputs` VS Code, Codex TOML).
- **v1.3.0 — task 3.1** ✅ — `validate` kini mengecek sinkronisasi jumlah server/kategori/bundle di `README.md`, `README.en.md`, `CATALOG.md`, daftar id CATALOG vs `catalog.json`, serta frontmatter & nama folder `SKILL.md`; tersedia `npm run validate`.
- **v1.3.0 — task 3.2** ✅ — katalog diperluas menjadi **45 MCP server** (+`markitdown`, `notion`, `tavily`, `semgrep`, `sentry`, `supabase`) dan **8 bundle** (+`docs-knowledge`); seluruh entri bebas secret dan lolos validasi.
- **v1.3.0 — task 3.3** ✅ — skill `/nebula-security-audit` ditambahkan (total **3 skill bawaan**) dengan frontmatter pemicu otomatis, langkah actionable, dan batasan jelas; seluruh `SKILL.md` tervalidasi.
- **v1.3.0 — task 3.4** ✅ — GitHub Actions (Node 20/22/24 + cek `npm pack --dry-run`), `CHANGELOG.md`, `CONTRIBUTING.md`, template Issue/PR, guard argumen CLI tanpa nilai (`--config` tanpa nilai, dll), dan test infrastruktur.
- **v1.4.0 — task 4.1** ✅ — `nebula measure` (Context Budget Manager): ukur jumlah tool + estimasi token skema via stdio & HTTP/SSE, pagination, placeholder guard, `--bundle`/`--budget`/`--timeout`/`--json`, redaksi secret, timeout + kill proses anak.
- **Status pengujian:** 26/26 test `node --test` lulus; `npm run validate` lulus (6 pass, 0 fail, 1 skip).

## Kredit & Lisensi

- **Nebula MCP Suite** adalah rebranding dan pengembangan dari proyek MIT **[AdhaRafi/antigravity-mcp-starter-pack](https://github.com/AdhaRafi/antigravity-mcp-starter-pack)**. Copyright notice asli tetap dipertahankan di [`LICENSE`](./LICENSE).
- Template, dokumentasi, dan CLI di repository ini berlisensi **[MIT](./LICENSE)**.
- Seluruh MCP server, plugin, dan skill pihak ketiga tetap mengikuti hak cipta dan lisensi pembuat aslinya.
- _Disclaimer:_ Ini adalah proyek komunitas/pribadi, bukan repository resmi Google maupun pihak asal.
