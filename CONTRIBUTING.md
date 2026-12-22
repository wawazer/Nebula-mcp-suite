# Contributing to Nebula MCP Suite

Terima kasih sudah mau berkontribusi! Panduan ini menjelaskan cara kerja
repo, aturan keamanan, dan checklist agar PR kamu cepat di-review.

## Prasyarat

- **Node.js 20+** (tanpa `npm install`; repo ini **zero dependency**).
- Git.
- Tidak perlu akun berbayar untuk menjalankan CLI, test, atau validasi.

## Menjalankan Lokal

```bash
node bin/cli.js --help
node bin/cli.js validate --repo-only
node bin/cli.js validate
npm test          # node --test
npm run validate  # node bin/cli.js validate --repo-only
```

Butuh bantuan environment?

```bash
node bin/cli.js doctor
```

Lokasi config default dapat di-override lewat `NEBULA_MCP_CONFIG` /
`AG_MCP_CONFIG` (config) dan `NEBULA_SKILLS_DIR` / `AG_SKILLS_DIR` (skills).

## Aturan Keamanan (Wajib)

1. **Jangan pernah commit credential asli** — API key, PAT, token, password,
   private key, atau `mcp_config.json` lokal. Gunakan placeholder
   `<UPPER_SNAKE_CASE>` (contoh: `<YOUR_GITHUB_PAT>`).
2. Jangan menaruh path absolut pribadi di `mcp_config.example.json`.
3. Jangan menampilkan nilai secret di issue, PR, log, atau screenshot. Samarkan
   (mis. 4 karakter awal + `…`).
4. Jika menemukan secret yang bocor di repo, ikuti [`SECURITY.md`](./SECURITY.md):
   rotasi dulu, baru bersihkan working tree/history.
5. Semua perintah yang menulis config/skills wajib: memvalidasi input, menolak
   JSON rusak, dan membuat backup `.bak` sebelum menimpa.
6. Pertahankan perilaku default perintah lama; perubahan harus aditif dan tidak
   breaking.

## Menambah MCP Server ke Katalog

Semua sumber data harus sinkron. Update file berikut:

1. `catalog.json` — tambahkan entry dengan `id`, `category`, `description`,
   dan metadata lain sesuai skema entry yang ada.
2. `mcp_config.example.json` — tambahkan template bersih (tanpa secret/path
   pribadi). Gunakan `<YOUR_..._API_KEY>` bila butuh kredensial.
3. `CATALOG.md` — tambahkan baris di kategori yang sesuai
   (`| \`id\` | transport | butuh key? | deskripsi | perintah/URL |`).
4. `README.md` & `README.en.md` — jika menambah/menghapus server, perbarui
   badge, headline, dan jumlah kategori.
5. `bundles.json` (opsional) — masukkan ke bundle yang relevan.
6. Jalankan `npm run validate` dan `npm test`.

Kriteria minimum server baru: open-source/dapat diaudit, masih dirawat, tidak
mewajibkan akun berbayar untuk fungsi dasar, dan bebas secret di template.

## Menambah atau Mengubah Skill

- Satu folder per skill di `skills/<nama-skill>/SKILL.md`.
- Folder name harus sama dengan `name` di frontmatter YAML dan hanya memakai
  huruf kecil, angka, dan tanda hubung (`[a-z0-9-]+`).
- Frontmatter wajib punya `name` dan `description` yang memicu pemakaian
  otomatis (jelaskan *kapan* skill dipakai, bukan cuma *apa* isinya).
- Isi harus actionable: langkah bernomor, contoh/format output, dan batasan
  jelas (mis. tidak melakukan eksploitasi live, tidak mencetak secret).
- Perbarui jumlah skill di badge & headline `README.md` / `README.en.md` agar
  `validate` tetap lulus.

## Menambah atau Mengubah Bundle

- Edit `bundles.json`; setiap id server harus ada di `catalog.json` dan
  `mcp_config.example.json`.
- Perbarui tabel bundle di `README.md`, `README.en.md`, serta angka di badge
  dan headline.
- Bundle tidak boleh duplikat id dan harus punya `description`.

## Menambah atau Mengubah Perintah CLI

- Tambahkan flag bernilai ke `valueFlags` di `parseArgs` dan dokumentasikan di
  `cmdHelp` (`bin/cli.js`).
- Tulis fungsi `cmd<Nama>` lalu daftarkan dispatch-nya di bagian bawah file.
- Dukung `--json` dengan stdout bersih (hanya JSON valid; error ke `stderr`)
  dan gunakan `paint()` agar warna menghormati `NO_COLOR`/`FORCE_COLOR`.
- Jangan menambah dependency runtime; gunakan modul bawaan `node:*`.
- Jangan pernah mencetak nilai secret dari config/env/header; redaksi pesan
  error bila perlu.
- Tambahkan test di `tests/*.test.js` dan dokumentasikan perintah/opsinya di
  `README.md` serta `README.en.md`.

## Gaya Kode & Test

- Ikuti gaya `bin/cli.js`: ESM, tanpa dependency eksternal, helper kecil,
  pesan error jelas ke `stderr` (stdout tetap bersih untuk `--json`).
- Setiap fitur/perbaikan wajib punya test di `tests/*.test.js` (mis.
  `tests/cli.test.js`, `tests/measure.test.js`) memakai `node:test` dan lulus
  di Node 20+.
- Jangan menambah dependency runtime; jika butuh tool eksternal di CLI,
  laporkan lewat `doctor` alih-alih meng-install otomatis.
- Pastikan `npm test` dan `npm run validate` lulus sebelum membuka PR.
- CI menjalankan test & validasi di Node 20/22/24 serta mengecek isi
  `npm pack --dry-run` (tidak boleh memuat `tests/`, `prd.md`, `.github/`,
  atau file secret/backup).

## Pull Request

- Jelaskan **apa** yang berubah dan **kenapa**; tautkan issue terkait bila ada.
- Sertakan cara verifikasi (perintah yang dijalankan + hasilnya).
- PR kecil dan fokus lebih mudah di-review; pisahkan refactor dari fitur.
- Pastikan checklist di template PR terisi.
- Dengan mengirim PR, kamu setuju kontribusimu dirilis di bawah lisensi
  [MIT](./LICENSE) repo ini.

## Melaporkan Bug / Usulan Fitur

Gunakan template Issue yang tersedia di `.github/ISSUE_TEMPLATE/` dan sertakan
versi Node, OS, serta langkah reproduksi. Untuk isu keamanan sensitif, jangan
buka issue publik — ikuti panduan di [`SECURITY.md`](./SECURITY.md).
