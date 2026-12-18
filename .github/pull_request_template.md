## Ringkasan Perubahan

<!-- Apa yang berubah dan kenapa. Tautkan issue: Closes #... -->

## Jenis Perubahan

- [ ] Bug fix
- [ ] Fitur baru (CLI / katalog / bundle / skill)
- [ ] Dokumentasi
- [ ] Infrastruktur / CI

## Cara Verifikasi

```bash
npm test
npm run validate
```

<!-- Tambahkan perintah/manual check lain yang relevan dan hasilnya. -->

## Checklist

- [ ] `npm test` lulus
- [ ] `npm run validate` lulus
- [ ] Test baru ditambahkan untuk fitur/perbaikan (jika relevan)
- [ ] Dokumentasi diperbarui (`README.md`, `README.en.md`, `CATALOG.md`, `CHANGELOG.md`) bila perlu
- [ ] Jumlah server/bundle/skill sinkron di badge, headline, dan tabel
- [ ] Tidak ada secret, API key, token, atau path pribadi di diff
- [ ] Tidak menambah dependency eksternal (tetap zero-dependency)
- [ ] Perilaku default perintah lama tidak berubah (aditif)
- [ ] Perubahan ditulis di bawah lisensi MIT repo ini
