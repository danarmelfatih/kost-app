# Kost App — Manajemen Kos

Aplikasi manajemen kos untuk pemilik dan penghuni, built dengan Express (Bun), PostgreSQL, Nginx, dan Docker.

## Teknologi Stack

- **Frontend**: HTML, CSS, JavaScript (vanilla), responsif untuk ponsel
- **Backend**: Express di runtime Bun, autentikasi JWT, scheduled jobs
- **Database**: PostgreSQL 16 (container Docker)
- **Reverse Proxy**: Nginx (HTTPS, file serving, ACME/certbot)
- **Container**: Docker Compose (web/nginx, api, db)
- **Email**: SMTP fallback ke log development (`streamTransport`)

## Fitur Utama

- **Pemilik**: mendaftar/login, kelola kamar & penghuni, lihat dashboard pemasukan/tunggakan, konfirmasi/tolak bukti pembayaran, set informasi kos & rekening tujuan transfer
- **Penghuni**: daftar akun mandiri (dari halaman login), login, lihat tagihan aktif/jatuh tempo, upload bukti transfer, lihat riwayat pembayaran, logout
- **Otomatis**: pembuatan tagihan bulanan (cron), pengingat email (H-3, hari-H), penandaan terlambat
- **Validasi**: input backend (zod), ukuran/file tipe bukti, rate limiting, CORS

## Akun Demo

| Role | Email | Kata Sandi |
|------|-------|------------|
| Pemilik | `demo@kost.test` | `password123` |
| Penghuni 1 | `budi@kost.test` | `password123` |
| Penghuni 2 | `siti@kost.test` | `password123` |

Data demo: 3 kamar (A1 800rb, A2 800rb, B1 900rb), Budi di A1 (Des 2026 lunas tunai), Siti di B1 (Des 2026 menunggu konfirmasi). Dashboard demo: income 800.000, rooms 3 (2 terisi / 1 kosong), pending 1, delinquent 0.

> Data demo bisa diisi ulang kapan saja: `sh scripts/seed-demo.sh` (lihat bagian Docker di bawah). Perintah ini menghapus **data tabel** aplikasi lalu mengisi ulang (volume & struktur tidak disentuh).

## Jalankan (Docker)

Satu-satunya cara menjalankan aplikasi adalah lewat **Docker Compose**. Tidak perlu memasang PostgreSQL, Bun, atau Python, dan **tidak perlu** `bun run dev` di laptop.

Prasyarat: **Docker + Docker Compose** (daemon Docker harus menyala).

### Start pertama kali / setelah ubah kode
```bash
docker compose up -d --build
```

### Start harian (setelah laptop mati/restart)
```bash
docker compose up -d
```
Data tetap aman karena disimpan di volume Docker `kost-app_pgdata` (tidak hilang saat laptop mati atau perintah ini dijalankan ulang).

Kapan perlu `--build`?

| Situasi | Perintah |
|---------|----------|
| Start biasa / setelah laptop mati | `docker compose up -d` |
| Ubah `backend/Dockerfile` atau `package.json` (dependency) | `docker compose up -d --build` |
| Tambah/ubah file migrasi di `backend/src/db/migrations/` | `docker compose up -d --build` |
| Hanya ubah kode `backend/src` (dev, ada hot-reload) | `docker compose up -d` (cukup) |

### Migrasi database
**Tidak perlu** menjalankan `bun run migrate` manual. Service `migrate` otomatis jalan setiap `docker compose up` dan **idempoten**: hanya menjalankan file migrasi yang belum tercatat di `schema_migrations`. Output normal tiap start: `Migrasi selesai.`

> Catatan: service `migrate` memakai kode dari **image** (bukan mount dev). Jadi setelah menambah file migrasi baru, wajib `--build` agar file ikut terpakai.

### Akses aplikasi
- Buka `http://localhost` (frontend + API lewat Nginx di `location /api/`).
- Health check: `curl http://localhost/api/health` → `{"success":true,"status":"ok","db":"connected"}`.
- Untuk lokal cukup HTTP; HTTPS/certbot hanya diperlukan saat deploy domain (lihat `docs/deployment.md`).

### Perintah berguna
```bash
docker compose ps          # status container
docker compose logs api    # log backend
docker compose stop        # hentikan (data tetap)
docker compose up -d       # nyalakan lagi
sh scripts/seed-demo.sh    # isi ulang data demo
```

### Peringatan
- **JANGAN** `docker compose down -v` — menghapus volume (semua data database & uploads hilang).
- **JANGAN** menjalankan `bun run dev` di laptop — akan ada dua API (host & container) dan membingungkan; Docker sudah menjalankan API dengan hot-reload (lewat `docker-compose.override.yml`).

## Cek Database via pgAdmin

pgAdmin hanyalah klien; database yang tampil di sana **adalah** database Docker (volume `kost-app_pgdata`). Untuk konek:

Di pgAdmin: **Servers → Register → Server**, isi:

| Field | Nilai |
|-------|-------|
| Name | `kost-docker` (judul bebas) |
| Host name/address | `localhost` (atau `127.0.0.1`) |
| Port | `5434` |
| Maintenance database | `postgres` |
| Username | `kost_user` |
| Password | nilai `POSTGRES_PASSWORD` di `.env` |
| Save Password | centang |

Lalu buka `kost-docker → Databases → kost_app → Schemas → public → Tables` — harus ada **8 tabel**: `users, properties, rooms, tenants, invoices, payments, reminder_logs, schema_migrations`.

> Port `5434` hanya terbuka untuk laptop karena `docker-compose.override.yml` (override ini **tidak** dipakai di VPS dan tidak di-commit). Di produksi database tidak diekspos ke publik.

## Tes Regresi (82/82)

Setelah kode di atas jalan, jalankan ulang 3 skrip tes yang ada di `/tmp/opencode/kosttest/`:
- `run.sh` — memeriksa pembayaran (target 40/40 hijau)
- `dashboard.sh` — memeriksa ringkasan dashboard (target 31/31 hijau)
- `reminder.sh` — memeriksa pengingat tagihan (target 11/11 hijau)

Jika semua hijau, regresi lulus 82/82.

## Dokumentasi

- `docs/deployment.md` — panduan deploy produksi (server prep, DNS, HTTPS, backup, monitoring)
- `docs/api.md` — dokumentasi endpoint API lengkap
- `docs/erd.md` — ERD diagram dan aturan indeks tabel
- `docs/test-report.md` — laporan hasil regresi
- `docs/user.guide.md` — panduan penggunaan aplikasi (pemilik & penghuni)
- `docs/changelog.md` — riwayat perubahan versi
- `docs/prd.md` — requirement document proyek QODR

Catatan: beberapa fitur dari PRD masih dalam pengembangan atau belum memiliki UI (lihat bagian "Gaps" di bawah).

## Gaps & Catatan

Fitur berikut masih belum sepenuhnya diimplementasikan (bukan bug, tapi rekurangan/PRD gap):
- **Registrasi UI pemilik** — hanya tersedia via API (`POST /api/auth/register`). Halaman register khusus pemilik belum dibuat di frontend (halaman `/register.html` saat ini untuk **penghuni**).
- **Informasi rekening tujuan transfer di UI** — backend sudah ada (`GET /api/properties/mine` untuk penghuni, `PUT /api/properties` untuk pemilik), namun tampilan di halaman owner/settings dan tenant-home belum sepenuhnya diintegrasikan.
- **Pencarian nama** pada kamar & penghuni — sudah ditambahkan filter `?q=` di backend (`/api/rooms?q=...` dan `/api/tenants?q=...`), namun UI input pencarian belum sepenuhnya dihubungkan di semua halaman.
- **Reminder berkelanjutan** — implementasi awal H-3, hari-H, H+1 saja (sesuai tes). Perluas ke "selama menunggak" (tiap hari keterlambatan) bisa ditambahkan kemudian.
- **Registrasi mandiri penghuni** — sudah tersedia: halaman `/register.html` (tautan "Daftar sebagai penghuni" di halaman login) membuat akun `tenant` tanpa kamar. Akun baru muncul di menu Penghuni pada kartu **Penghuni terdaftar mandiri**; pemilik klik **Tempatkan** untuk memberi kamar. Akun yang sudah terdaftar otomatis dipakai ulang (tidak membuat akun ganda).
- **Backup & restore harian** — skrip sudah dibuat (`scripts/backup.sh`, `scripts/restore.sh`) namun belum dijadwalkan (cron) di production.

## Kontribusi

1. Fork repository
2. Buat branch fitur (`git checkout -b fitur/xyz`)
3. Commit perubahan (`git commit -m "feat: ..."`)
4. Push ke branch (`git push origin fitur/xyz`)
5. Ajukan Pull Request

Semua kode harus melewati tes regresi `82/82` sebelum di-merge.

## Lisensi

Proyek akhir QODR — Q4 2026.