# Kebijakan Keamanan (Security Policy) — Nebula MCP Suite

## Prinsip Keamanan Repo Ini

- Repo ini **hanya menyimpan template konfigurasi bersih** (`mcp_config.example.json`) dengan placeholder seperti `<YOUR_GITHUB_PAT>` dan `<YOUR_FIGMA_API_KEY>`.
- `.gitignore` secara eksplisit memblokir `mcp_config.json`, `mcp_config.json.bak`, `.env`, `*.key`, `*.pem`, `*secret*`, `*token*`, dan `dbhub.toml`.
- Saat `nebula install` menulis ke `mcp_config.json` yang sudah ada, CLI **otomatis membuat salinan cadangan** (`mcp_config.json.bak`) dan menolak menimpa file JSON yang rusak.

## Tips Aman Saat Menggunakan / Fork Repo Ini

1. **Jangan pernah commit `mcp_config.json` asli** yang sudah berisi API key atau token ke GitHub publik.
2. Gunakan **token dengan hak akses minimum** (*least privilege*) — misalnya GitHub Fine-Grained PAT khusus repo tertentu saja.
3. Untuk `filesystem` MCP, batasi argumen direktori hanya ke folder workspace proyekmu, jangan ke seluruh root drive (`C:\` atau `/`).
4. Periksa dulu repo sumber pihak ketiga sebelum menjalankan script/binary lokal di komputermu.
5. Simpan kredensial di environment variable atau secret manager, bukan langsung di file yang ikut ter-commit.

## Melaporkan Masalah

Jika menemukan tautan paket rusak, kesalahan dokumentasi, atau celah keamanan di skrip CLI Nebula, silakan buka Issue di repository ini.

## Perkembangan Keamanan & Validasi (v1.3.0)

- **Status saat ini:** Nebula MCP Suite **v1.3.0** (+ `nebula measure` untuk v1.4.0) — 45 MCP server, 8 bundle, 3 skill; 26/26 test lulus dan `npm run validate` lulus.
- **`nebula measure` (v1.4.0 task 4.1):** hanya menjalankan server yang dikonfigurasi, melewati entry ber-placeholder (`needs-values`), tidak menulis config, membatasi output 5 MB, mematikan proses anak saat timeout/selesai, dan meredaksi nilai env/header/query/args dari pesan error agar secret tidak bocor ke terminal atau log JSON.
- **Validasi otomatis:** `validate` memindai `mcp_config.example.json` terhadap pola secret umum (`ghp_`, `github_pat_`, `sk-`, `AKIA`, JWT), menolak entry yang tidak sinkron dengan katalog, dan memastikan dokumentasi (README/CATALOG) serta frontmatter `SKILL.md` valid.
- **Entri baru v1.3.0:** `markitdown`, `notion`, `tavily`, `semgrep`, `sentry`, `supabase` — semuanya berupa template bersih; hanya `tavily` yang membutuhkan API key dengan placeholder `<YOUR_TAVILY_API_KEY>`. Endpoint remote memakai HTTPS resmi (Notion, Sentry, Supabase).
- **Rekomendasi tetap:** jangan commit `mcp_config.json` asli; untuk server berbasis `uvx`/`npx` (`markitdown`, `semgrep`, `tavily`), pin/audit versi paket bila dipakai di lingkungan produksi.
- **CI keamanan (v1.3.0, task 3.4):** GitHub Actions (Node 20/22/24) menjalankan `node --test` dan `node bin/cli.js validate --repo-only` di setiap push/PR, plus job cek isi paket `npm pack --dry-run` agar test/secret tidak ikut terbit.
- **Skill audit:** `/nebula-security-audit` menyediakan alur aman untuk secret scan, review supply-chain, SAST (`semgrep`), triage (`sentry`), dan audit config MCP tanpa pernah menampilkan nilai secret.
