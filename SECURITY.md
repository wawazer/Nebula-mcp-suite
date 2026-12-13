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
