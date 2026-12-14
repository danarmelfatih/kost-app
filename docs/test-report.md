# Laporan Tes

Tanggal: 10 Desember 2026
Lingkungan pengembangan: Bun + Express 5, PostgreSQL 18 (lokal, DB `kost_app`).
Lingkungan produksi (uji Docker): PostgreSQL 16, Bun Alpine, Nginx 1.27.

## Ringkasan

| Modul | Skenario | Hasil |
| --- | --- | --- |
| Pembayaran | Upload, konfirmasi, tolak, tunai, unduh bukti, validasi berkas, otorisasi | **40/40 lolos** |
| Dashboard & checkout | Ringkasan pemilik, tunggakan aktif vs historis, peringatan checkout, akses role | **31/31 lolos** |
| Pengingat email | H-3, hari-H, H+1, pencatatan log, anti-duplikat | **11/11 lolos** |
| **Total** | | **82/82 lolos** |

## Cara menjalankan

```bash
# Server dev harus hidup (bun run dev) dan DB kost_app terisi skema.
bash /tmp/opencode/kosttest/run.sh        # modul pembayaran
bash /tmp/opencode/kosttest/dashboard.sh  # dashboard + peringatan checkout
bash /tmp/opencode/kosttest/reminder.sh   # pengingat email (fallback dev)
```

## Cakupan pengujian

### Pembayaran (40 cek)
- Unggah bukti valid (PNG) → menunggu konfirmasi.
- Tolak berkas non-gambar (PDF palsu), file terlalu besar, field salah.
- Konfirmasi bukti → tagihan `lunas`; tolak bukti dengan alasan.
- Catat pembayaran tunai oleh pemilik.
- Unduh/pratinjau bukti: pemilik boleh, penghuni hanya miliknya (403/404).
- Otorisasi: tanpa token 401, role salah 403.
- Anti-duplikat: unggah ganda saat menunggu → 409; tagihan lunas tidak bisa dibayar lagi.

### Dashboard & checkout (31 cek)
- Pemasukan bulan berjalan dari tagihan lunas, jumlah kamar terisi/kosong.
- Tagihan belum dibayar (belum_bayar + terlambat) dan jumlah menunggu konfirmasi.
- Penunggak aktif (penghuni aktif) dipisah dari tunggakan historis (penghuni keluar).
- Checkout saat masih ada tunggakan tetap boleh + mengembalikan `unpaidCount`
  dan pesan peringatan; setelah checkout status kamar berubah.
- Penghuni tidak boleh mengakses dashboard pemilik (403).

### Pengingat email (11 cek)
- Tagihan jatuh tempo H-3, H, H+1 masing-masing memicu email.
- Setiap percobaan tercatat di `reminder_logs` (terkirim/gagal + pesan error).
- Job dijalankan dua kali pada hari yang sama tidak mengirim ulang (anti-duplikat,
  total putaran kedua = 0, jumlah log tetap).

## Uji container (Docker, mode produksi)

- `docker compose up -d --build` berhasil membangun image `api` (Bun).
- Service `migrate` menjalankan 8 migrasi sebelum API start.
- `/api/health` lewat Nginx → `{"success":true,"status":"ok","db":"connected"}`.
- Frontend statis (`login.html`, `assets/js/api.js`) → HTTP 200 lewat Nginx.
- Registrasi, CRUD kamar/penghuni/tagihan, pembayaran tunai, dan dashboard
  berjalan melalui satu origin (Nginx) tanpa error.
- `docker compose config` valid; konfigurasi Nginx lolos saat container start.

## Batasan yang diketahui

- **Email dev**: tanpa `SMTP_HOST`, email hanya dicatat ke log (tidak benar-benar
  dikirim) dan dihitung "terkirim" pada dev. Di produksi, email ditolak bila SMTP
  belum diisi (tidak diam-diam gagal). Pengiriman nyata perlu kredensial SMTP.
- **WhatsApp**: berupa tautan manual `wa.me` (bukan pengiriman otomatis).
- **Penghuni masuk setelah tanggal jatuh tempo**: tidak otomatis mendapat tagihan
  bulan pertama; pemilik membuat tagihan manual (perilaku MVP yang disepakati).
- **Pengaturan**: baru mencakup data akun + ubah kata sandi; pengaturan rekening/
  info kos belum tersedia endpoint-nya.
- **E2E browser**: tidak dijalankan di lingkungan ini (tidak ada browser headless);
  UI divalidasi lewat cek sintaks/import (build) dan pengujian API end-to-end.

## Catatan data uji

Data uji berada di database pengembangan `kost_app`. Untuk membersihkan:

```sql
TRUNCATE reminder_logs, payments, invoices, tenants, rooms, properties, users
RESTART IDENTITY CASCADE;
```

Database produksi (VPS) dimulai kosong; buat akun pemilik lewat
`POST /api/auth/register`.
