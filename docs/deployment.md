# Panduan Deploy ke VPS

Aplikasi berjalan sebagai 4 container Docker: `db` (PostgreSQL), `migrate`
(migrasi sekali jalan), `api` (Express + Bun), dan `web` (Nginx: frontend +
proxy `/api`). Database dan API **tidak** dibuka ke publik; hanya port 80/443.

## 1. Prasyarat

- VPS Ubuntu 22.04/24.04 (minimal 1 vCPU, 1 GB RAM, disk 10 GB).
- Domain (mis. `kost.example.com`) yang bisa diatur DNS-nya.
- Akses SSH ke server.

## 2. Siapkan server

```bash
# Login sebagai root / user sudo
sudo apt update && sudo apt upgrade -y
sudo apt install -y ca-certificates curl git

# Pasang Docker + plugin compose
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"   # logout/login agar berlaku

# Firewall: hanya SSH, HTTP, HTTPS
sudo ufw allow OpenSSH
sudo ufw allow 80
sudo ufw allow 443
sudo ufw --force enable
```

## 3. Unggah kode

```bash
# Di server
sudo mkdir -p /opt/kost-app && sudo chown "$USER":"$USER" /opt/kost-app
git clone <URL_REPO_ANDA> /opt/kost-app   # atau scp -r dari laptop
cd /opt/kost-app
```

## 4. Konfigurasi environment

```bash
cp .env.production.example .env
# Buat dua secret acak:
openssl rand -hex 32   # -> POSTGRES_PASSWORD
openssl rand -hex 32   # -> JWT_SECRET
nano .env
```

Isi minimal:

```env
NODE_ENV=production
POSTGRES_DB=kost_app
POSTGRES_USER=kost_user
POSTGRES_PASSWORD=<hasil openssl #1>
JWT_SECRET=<hasil openssl #2>
CORS_ORIGIN=https://kost.example.com
```

> Jangan memakai password contoh. Jangan commit `.env`.

## 5. Arahkan domain

Di panel DNS, buat **A record**:

- `kost.example.com` → IP publik VPS
- (opsional) `www` → IP publik VPS

Tunggu propagasi (biasanya 1–5 menit), cek dengan `dig +short kost.example.com`.

## 6. Deploy pertama

```bash
./scripts/deploy.sh
```

Skrip akan:

1. `docker compose up -d --build`
2. Menjalankan service `migrate` (skema DB) sebelum `api`
3. Menyalakan `api` dan `web`
4. Mengecek health API

Verifikasi:

```bash
curl http://<IP_ATAU_DOMAIN>/api/health
# {"success":true,"status":"ok","db":"connected"}
```

Buka `http://kost.example.com` → halaman login. Daftarkan akun pemilik lewat
`POST /api/auth/register` atau minta admin membuatkannya.

## 7. Aktifkan HTTPS (Let's Encrypt)

`nginx/default.conf` sudah menyediakan lokasi verifikasi domain. Terbitkan
sertifikat:

```bash
docker compose --profile ssl run --rm certbot certonly \
  --webroot -w /var/www/certbot \
  -d kost.example.com -d www.kost.example.com \
  --email email-anda@example.com --agree-tos --no-eff-email
```

Lalu pakai konfigurasi SSL:

```bash
# ganti example.com -> domain Anda
cp nginx/ssl.conf.example nginx/default.conf
nano nginx/default.conf     # sesuaikan server_name & path sertifikat
docker compose restart web
```

Cek: `https://kost.example.com` harus terbuka dengan gembok.

**Perpanjangan otomatis** (sertifikat berlaku 90 hari). Tambahkan cron:

```bash
crontab -e
# tiap hari 03:00
0 3 * * * cd /opt/kost-app && docker compose --profile ssl run --rm certbot renew --webroot -w /var/www/certbot --quiet && docker compose exec -T web nginx -s reload
```

## 8. Backup & restore

Backup manual (dibuat di `backups/`, retensi 14 hari):

```bash
./scripts/backup.sh
```

Jadwalkan harian pukul 02:00 (idempoten; aman dijalankan ulang):

```bash
./scripts/install-backup-cron.sh
```

Skrip di atas memasang satu entri cron untuk `scripts/backup.sh` dan menghapus
entri lama yang sama, sehingga tidak menumpuk. Jadwal lain bisa diubah lewat
`BACKUP_CRON="30 1 * * *" ./scripts/install-backup-cron.sh`.

Cek hasil:

```bash
crontab -l
```

Restore (menimpa data saat ini):

```bash
./scripts/restore.sh backups/kost_app_YYYYmmdd_HHMMSS.sql.gz
```

> Simpan salinan backup di luar server (mis. `rsync`/object storage) agar aman
> bila disk VPS rusak.

## 9. Monitoring & operasional

- **Health**: `GET /api/health` (dipakai uptime monitor, mis. Uptime Kuma).
- **Log**: `docker compose logs -f api` dan `docker compose logs -f web`.
- **Status container**: `docker compose ps`.
- **Restart**: `docker compose restart api` (tanpa kehilangan data).
- **Disk**: `docker system df`; bersihkan image lama bila perlu
  (`docker image prune -f`).

## 10. Update aplikasi

```bash
cd /opt/kost-app
./scripts/backup.sh          # amankan data dulu
git pull                     # ambil versi baru
./scripts/deploy.sh          # build + migrate + nyalakan
```

Migrasi baru di `backend/src/db/migrations` otomatis dijalankan oleh service
`migrate` (aman diulang; hanya yang belum tercatat yang dijalankan).

## 11. Catatan keamanan

- `NODE_ENV=production` → tanpa SMTP, pengiriman email ditolak (tidak diam-diam gagal).
- DB & API hanya di jaringan internal Docker; jangan tambahkan `ports` publik.
- `CORS_ORIGIN` harus domain HTTPS produksi.
- Ganti `JWT_SECRET`/`POSTGRES_PASSWORD` bila bocor, lalu deploy ulang.
- Untuk email, gunakan "app password" (Gmail) atau kredensial SMTP khusus.

## 12. Pemecahan masalah

| Gejala | Cek |
| --- | --- |
| `502 Bad Gateway` di `/api` | `docker compose logs api` (API mati / gagal env) |
| Halaman kosong / aset 404 | `docker compose logs web`; pastikan `frontend/` ter-mount |
| Migrasi gagal "database does not exist" | Volume lama dari project berbeda. Untuk server baru, pastikan `.env` benar; untuk reset lokal: `docker compose down -v` (menghapus data) |
| Email tidak terkirim | Isi `SMTP_*` di `.env`, deploy ulang; lihat `docker compose logs api` |
| Upload bukti gagal | Maksimal 2 MB, format JPG/PNG/PDF (dicek magic bytes) |
