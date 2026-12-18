# Katalog Lengkap MCP Servers — Nebula MCP Suite

Daftar lengkap **45 MCP Server** yang tersedia di [`catalog.json`](./catalog.json) dan [`mcp_config.example.json`](./mcp_config.example.json), dikelompokkan per kategori.

Gunakan CLI `nebula` untuk memasang hanya server yang kamu butuhkan:

```bash
node bin/cli.js install <nama-server>
# atau lewat bundle:
node bin/cli.js install --bundle core-dev
```

---

## 1. Desain, UI/UX & Frontend (`design-ui`)

| ID | Transport | API Key | Kegunaan | Cara Install / Sumber |
| --- | --- | --- | --- | --- |
| `21st` | HTTP | Ya | Cari komponen UI modern, tema, inspirasi desain, dan block video dari 21st.dev. | Remote HTTP (`https://21st.dev/api/mcp`) — butuh API key 21st.dev |
| `figma` | stdio | Ya | Baca layout, token, warna, dan download aset gambar dari file Figma ke kode. | `npx -y figma-developer-mcp` (`FIGMA_API_KEY`) |
| `cursor-talk-to-figma` | stdio | Tidak | Buat dan edit frame, teks, auto-layout, serta komponen Figma dua arah dari AI. | [grab/cursor-talk-to-figma-mcp](https://github.com/grab/cursor-talk-to-figma-mcp) |
| `figcraft` | stdio | Tidak | Buat, lint, dan audit desain Figma serta sinkronisasi design token via FigCraft CLI. | Pasang FigCraft CLI lokal (`figcraft-cli mcp`) |
| `antislop` | stdio | Tidak | Cek kontras warna (WCAG) agar desain UI aksesibel dan tidak terlihat generik. | [miqdadbadjuber/anti-slop](https://github.com/miqdadbadjuber/anti-slop) |

## 2. 3D, Animasi & Game (`3d-game`)

| ID | Transport | API Key | Kegunaan | Cara Install / Sumber |
| --- | --- | --- | --- | --- |
| `blender` | stdio | Tidak | Kontrol Blender via Python, inspeksi scene, import aset, hingga generate model 3D. | `pip install mcp-for-blender` + add-on Blender |
| `3dsmax` | stdio | Tidak | Buat objek, modifier, material, keyframe, dan export scene di Autodesk 3ds Max. | [BluntMan-420/MaxForge-MCP](https://github.com/BluntMan-420/MaxForge-MCP) |
| `threejs` | stdio | Tidak | Inspeksi scene Three.js, shader, material, kamera, screenshot, dan konversi GLTF ke R3F. | `npx -y threejs-devtools-mcp` |
| `manim` | stdio | Tidak | Render script Python Manim menjadi video animasi explainer 2D/3D dan diagram bergerak (`.mp4`). | `pip install manim mcp` + [abhiemj/manim-mcp-server](https://github.com/abhiemj/manim-mcp-server) |
| `mcp-motion` | stdio | Tidak | Buat animasi edukasi & infografis gaya 3Blue1Brown berbasis scene-graph dengan live web viewer. | `npx -y @ahmeterdempmk/mcp-motion` |
| `lottie-creator` | stdio | Tidak | Kontrol resmi LottieFiles Creator untuk buat dan edit shape, layer, serta keyframe animasi vektor. | `npx -y @lottiefiles/creator-mcp` |
| `lottiefiles` | stdio | Tidak | Cari dan ambil aset animasi Lottie gratis langsung dari katalog LottieFiles untuk video atau web. | `npx -y mcp-server-lottiefiles` |

## 3. Konten, Video & Dokumen (`content-docs`)

| ID | Transport | API Key | Kegunaan | Cara Install / Sumber |
| --- | --- | --- | --- | --- |
| `flow` | stdio | Tidak | Jalankan Google Flow lokal lewat Chrome untuk bikin karakter, gambar, klip video, narasi, caption, dan gabung film. | [GTAI-1/flow-mcp](https://github.com/GTAI-1/flow-mcp) |
| `ffmpeg-studio` | stdio | Tidak | AI video editor FFmpeg: auto-caption Whisper, format 9:16 TikTok/Reels/Shorts, beat-sync, jump cuts, transisi, & export MP4. | `uvx ffmpeg-mcp-studio` ([yubraaj11/ffmpeg-mcp](https://github.com/yubraaj11/ffmpeg-mcp)) |
| `ffmpeg` | stdio | Tidak | Potong/gabung video, gambar ke video, hapus jeda sunyi, & konversi format dengan binary FFmpeg bawaan. | `npx -y ffmpeg-mcp-server` (`FFMPEG_MCP_WORKSPACE`) |
| `youtube-transcript` | stdio | Tidak | Ambil transkrip/subtitle video YouTube untuk diringkas atau dianalisis. | `npx -y @kimtaeyoon83/mcp-server-youtube-transcript` |
| `docx` | stdio | Tidak | Baca, buat, edit paragraf, tabel, komentar, dan format dokumen Word (`.docx`). | `npx -y @knorq/docx-mcp-server` |
| `excel` | stdio | Tidak | Baca, tulis, format sel, dan buat tabel di spreadsheet Excel (`.xlsx`). | `npx -y @negokaz/excel-mcp-server` |
| `markitdown` | stdio | Tidak | Konversi PDF, Word, Excel, PowerPoint, gambar, dan HTML menjadi Markdown siap pakai untuk agent. | `uvx markitdown-mcp` (`pip install markitdown-mcp`) |
| `notion` | HTTP | Tidak | Baca, cari, dan kelola halaman serta database Notion lewat MCP resmi dengan OAuth. | Remote HTTP (`https://mcp.notion.com/mcp`) |

## 4. Browser, Scraping & Riset (`browser-research`)

| ID | Transport | API Key | Kegunaan | Cara Install / Sumber |
| --- | --- | --- | --- | --- |
| `playwright` | stdio | Tidak | Otomatisasi browser modern (klik, isi form, screenshot, network/console) untuk testing web. | `npx -y @playwright/mcp` |
| `puppeteer` | stdio | Tidak | Navigasi halaman, screenshot, klik, dan evaluasi JS lewat Puppeteer. | `npx -y @modelcontextprotocol/server-puppeteer` |
| `browser-mcp` | stdio | Tidak | Kontrol browser interaktif yang bisa berhenti meminta konfirmasi/login 2FA dari user. | `npx -y @agent360/browser-mcp` |
| `chrome-devtools` | stdio | Tidak | Debugging performa, trace, Lighthouse audit, heap snapshot (memory leak), dan network via DevTools. | `npx -y chrome-devtools-mcp` |
| `fetch` | stdio | Tidak | Ambil konten halaman web/dokumentasi publik dan ubah menjadi Markdown bersih. | `pip install mcp-server-fetch` |
| `firecrawl` | HTTP | Tidak | Web scraping, crawling, dan parsing konten halaman web terstruktur. | Remote HTTP (`https://mcp.firecrawl.dev/v2/mcp`) |
| `duckduckgo` | stdio | Tidak | Pencarian web cepat lewat DuckDuckGo tanpa API key. | `npx -y duckduckgo-mcp-server` |
| `arxiv` | stdio | Tidak | Cari, baca metadata, dan ekstrak isi paper riset ilmiah dari arXiv. | `npx -y @cyanheads/arxiv-mcp-server` |
| `context7` | HTTP | Tidak | Ambil dokumentasi library/framework versi terbaru agar AI tidak memakai API usang. | Remote HTTP (`https://mcp.context7.com/mcp`) |
| `tavily` | stdio | Ya | Pencarian web khusus AI dengan hasil terstruktur, ekstraksi konten, dan riset mendalam. | `npx -y tavily-mcp` (`TAVILY_API_KEY`) |

## 5. Coding, Database, Cloud & Utilitas (`dev-cloud`)

| ID | Transport | API Key | Kegunaan | Cara Install / Sumber |
| --- | --- | --- | --- | --- |
| `git` | stdio | Tidak | Operasi Git lengkap: status, diff, commit, branch, log, blame, dan worktree. | `npx -y @cyanheads/git-mcp-server` |
| `github` | HTTP | Ya | Kelola repo, branch, PR, issue, commit, dan push file langsung ke GitHub. | Remote HTTP (`https://api.githubcopilot.com/mcp/`) — butuh GitHub PAT |
| `filesystem` | stdio | Tidak | Baca, tulis, cari, dan kelola file di direktori workspace yang diizinkan. | `npx -y @modelcontextprotocol/server-filesystem <ALLOWED_DIR>` |
| `sqlite` | stdio | Tidak | Query SQL, buat tabel, dan inspeksi skema database SQLite lokal. | `pip install mcp-server-sqlite` |
| `dbhub` | stdio | Tidak | Koneksi multi-database (PostgreSQL, MySQL, MariaDB, dll.) yang hemat token. | `npx -y @bytebase/dbhub --config=<PATH_TO_DBHUB_TOML>` |
| `replit` | stdio | Ya | Kelola proyek Repl, edit file, jalankan app, dan deploy di Replit. | [NOVA-3951/Replit-MCP](https://github.com/NOVA-3951/Replit-MCP) (`REPLIT_TOKEN`) |
| `cloudflare` | HTTP | Tidak | Manajemen Cloudflare Workers, KV, D1, R2, dan konfigurasi edge via OAuth. | Remote HTTP (`https://mcp.cloudflare.com/mcp`) |
| `memory` | stdio | Tidak | Knowledge graph lokal persisten (entitas & relasi) agar agent mengingat konteks lintas sesi. | `npx -y @modelcontextprotocol/server-memory` |
| `sequential-thinking` | stdio | Tidak | Pecah masalah arsitektur/debugging kompleks langkah demi langkah secara terstruktur. | `npx -y @modelcontextprotocol/server-sequential-thinking` |
| `time` | stdio | Tidak | Cek waktu lokal saat ini dan konversi antar zona waktu secara akurat. | `pip install mcp-server-time` |
| `omp` | HTTP | Tidak | Validasi konfigurasi dan segmen tema terminal Oh My Posh. | Remote HTTP (`https://ohmyposh.dev/api/mcp`) |
| `omp-worker` | stdio | Tidak | Delegasi sub-task coding paralel ke worker lokal OMP. | `npx -y omp-worker-mcp` |
| `semgrep` | stdio | Tidak | Analisis keamanan dan kualitas kode statis (SAST) lintas bahasa dengan aturan Semgrep. | `uvx semgrep-mcp` |
| `sentry` | HTTP | Tidak | Telusuri issue, error, trace, dan performa aplikasi dari Sentry untuk debugging produksi via OAuth. | Remote HTTP (`https://mcp.sentry.dev/mcp`) |
| `supabase` | HTTP | Tidak | Kelola proyek Supabase: tabel, SQL, migration, edge function, dan auth lewat MCP resmi via OAuth. | Remote HTTP (`https://mcp.supabase.com/mcp`) |

---

## Perkembangan Katalog

**Status: Nebula MCP Suite v1.3.0 (17 Desember 2026)**

- **Total saat ini:** 45 MCP server dalam 5 kategori, 8 bundle, 3 skill bawaan.
- **v1.2.0:** katalog inti 39 server & 7 bundle dari fondasi starter pack, dengan CLI siklus penuh (`update`, `diff`, `export` multi-client).
- **v1.3.0 — task 3.2:** penambahan 6 server baru — `markitdown` & `notion` (`content-docs`), `tavily` (`browser-research`), `semgrep`, `sentry`, `supabase` (`dev-cloud`) — serta bundle baru `docs-knowledge` (`notion`, `markitdown`, `fetch`, `memory`, `context7`).
- **v1.3.0 — task 3.1:** `validate` memastikan hitungan & daftar id di `CATALOG.md` selalu sinkron dengan `catalog.json`, `bundles.json`, dan README.
- **v1.3.0 — task 3.3:** ditambah skill `/nebula-security-audit` (secret scan, supply-chain review, SAST `semgrep`, triage `sentry`, audit config MCP) — total 3 skill bawaan.
- **Berikutnya:** kontribusi katalog baru wajib lolos `npm run validate`, bebas secret, dan terdokumentasi di README (ID/EN) + `CATALOG.md`; CI GitHub Actions (Node 20/22/24) menjaga test & validasi tetap hijau.
