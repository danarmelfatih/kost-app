# Changelog

Format mengikuti [Keep a Changelog](https://keepachangelog.com/) dan
[Semantic Versioning](https://semver.org/).

## [1.0.0] — 2026-12-10

Rilis pertama: aplikasi manajemen kos siap dipakai (pengembangan & produksi).

### Fitur
- **Autentikasi & peran**: register pemilik + kos pertama, login JWT, ubah kata
  sandi, pembatasan percobaan (rate limit), kontrol akses `owner`/`tenant`.
- **Manajemen kamar**: CRUD, harga & fasilitas, nomor unik per kos, status
  `kosong`/`terisi` otomatis, proteksi hapus bila terisi/beriwayat.
- **Manajemen penghuni**: tambah penghuni sekaligus akun login, assign kamar,
  tanggal masuk & jatuh tempo, ubah data, checkout dengan peringatan tunggakan.
- **Tagihan**: buat manual, generate periode berjalan, penandaan terlambat,
  filter status/bulan/tahun/penghuni, riwayat di portal penghuni.
- **Pembayaran**: unggah bukti (JPG/PNG/PDF ≤ 2 MB, validasi magic bytes),
  konfirmasi/tolak dengan alasan, pencatatan pembayaran tunai, pratinjau bukti
  oleh pemilik atau pemilik datanya.
- **Dashboard pemilik**: pemasukan bulan berjalan, kamar terisi/kosong, tagihan
  belum dibayar, bukti menunggu konfirmasi, penunggak aktif vs tunggakan
  historis, tautan WhatsApp untuk menagih.
- **Pengingat email**: job harian 08:00 WIB untuk H-3, hari-H, dan H+1, log
  pengiriman, anti-duplikat per hari; fallback log pada pengembangan tanpa SMTP.
- **Frontend**: halaman pemilik (dashboard, kamar, penghuni, tagihan, pembayaran,
  pengaturan) dan portal penghuni (beranda, bayar, riwayat, profil), responsif,
  berbahasa Indonesia.

### Produksi & operasional
- Docker multi-container: `db` (PostgreSQL), `migrate` (one-shot), `api` (Bun),
  `web` (Nginx), `certbot` (profil SSL).
- Nginx: sajikan frontend, proxy `/api`, gzip, cache aset, batas upload.
- Konfigurasi HTTPS contoh (`nginx/ssl.conf.example`) + panduan Let's Encrypt.
- Skrip `deploy.sh`, `backup.sh` (dump harian + retensi 14 hari), `restore.sh`.
- Template environment produksi (`.env.production.example`).
- Dokumentasi: API, ERD, panduan deploy, panduan pengguna, laporan tes.

### Perbaikan
- Memperbaiki urutan start container: migrasi dijalankan sebelum API (mencegah
  error "relation does not exist" saat job terjadwal).
- Menyeragamkan nama middleware `rateLimit.js`.
- Menghapus berkas scaffolding frontend yang kosong/tidak terpakai.

### Catatan
- WhatsApp masih berupa tautan manual `wa.me` (bukan pengiriman otomatis).
- Email nyata memerlukan konfigurasi `SMTP_*`; di produksi pengiriman ditolak
  bila SMTP belum diisi.
