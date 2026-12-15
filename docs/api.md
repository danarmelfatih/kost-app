# Dokumentasi API

Base URL: `http://localhost:3000/api` (dev) atau `https://<domain>/api` (produksi).
Semua respons berformat JSON.

## Autentikasi

- Login menghasilkan **JWT**. Kirim pada setiap request yang butuh login:

  ```
  Authorization: Bearer <token>
  ```

- Peran (`role`): `owner` (pemilik kos) dan `tenant` (penghuni).
- Token disimpan frontend di `localStorage` (key `kost.session`).

## Format respons

Sukses:

```json
{ "success": true, "message": "...", "data": { } }
```

Gagal:

```json
{ "success": false, "message": "Pesan kesalahan", "errors": { "field": ["..."] } }
```

`errors` hanya muncul pada kesalahan validasi (400).

## Kode status umum

| Status | Arti |
| --- | --- |
| 200 / 201 | Sukses (201 untuk pembuatan data) |
| 400 | Validasi gagal / berkas tidak valid / JSON rusak |
| 401 | Belum login atau token tidak valid |
| 403 | Peran tidak berhak |
| 404 | Data / endpoint tidak ditemukan |
| 409 | Konflik aturan bisnis (duplikat, kamar terisi, dll.) |
| 429 | Terlalu banyak percobaan login/registrasi (rate limit) |
| 500 | Kesalahan server |

## Enumerasi

- Status kamar: `kosong` | `terisi` (otomatis)
- Status penghuni: `aktif` | `keluar`
- Status tagihan: `belum_bayar` | `menunggu_konfirmasi` | `lunas` | `terlambat`
- Status pembayaran: `menunggu` | `dikonfirmasi` | `ditolak`
- Metode pembayaran: `transfer` | `tunai`

---

## Health

### `GET /health`
Cek API + koneksi database. Publik.

```json
{ "success": true, "status": "ok", "db": "connected" }
```

---

## Auth

### `POST /auth/register` — publik (rate limit)
Mendaftarkan pemilik baru sekaligus membuat kos pertamanya.

```json
{
  "name": "Budi",
  "email": "budi@example.com",
  "phone": "08123456789",
  "password": "rahasia123",
  "propertyName": "Kos Budi"
}
```

Respons `201`: `data = { user, token }`.

### `POST /auth/register/tenant` — publik (rate limit)
Mendaftarkan akun penghuni secara mandiri (role `tenant`, belum terhubung ke kamar). Akun langsung muncul di panel pemilik pada bagian **Penghuni terdaftar mandiri**; pemilik menempatkannya ke kamar lewat `POST /tenants/place` (atau `POST /tenants` dengan email yang sama). Akun yang sudah ada dipakai ulang (tidak membuat akun ganda).

```json
{
  "name": "Siti",
  "email": "siti@example.com",
  "phone": "08123456789",
  "password": "rahasia123"
}
```

Respons `201`: `data = { user, token }`. Jika email sudah terdaftar → `409`.

### `POST /auth/login` — publik (rate limit)

```json
{ "email": "budi@example.com", "password": "rahasia123" }
```

Respons: `data = { user, token }`.

### `GET /auth/me` — login
Respons: `data = { user }`.

### `PUT /auth/password` — login

```json
{ "currentPassword": "rahasia123", "newPassword": "rahasia456" }
```

---

## Kamar (khusus `owner`)

### `GET /rooms?status=kosong|terisi`
Daftar kamar milik kos pemilik.

### `POST /rooms`

```json
{
  "roomNumber": "A1",
  "roomType": "AC",
  "price": 850000,
  "facilities": "Kasur, lemari, wifi"
}
```

`roomNumber` & `price` wajib. Status kamar diatur otomatis (tidak bisa diisi).

### `GET /rooms/:id`
Detail satu kamar.

### `PUT /rooms/:id`
Ubah sebagian field (`roomNumber`, `roomType`, `price`, `facilities`).

### `DELETE /rooms/:id`
Hapus kamar. **409** bila kamar `terisi` atau punya riwayat tagihan/penghuni.

---

## Penghuni (khusus `owner`)

### `GET /tenants?status=aktif|keluar`
Daftar penghuni yang sudah punya kamar.

### `GET /tenants/unassigned`
Daftar akun `tenant` yang mendaftar mandiri dan belum punya kamar. Dipakai kartu "Penghuni terdaftar mandiri" di UI pemilik.

### `POST /tenants`
Mendaftarkan penghuni + membuat akun login-nya, lalu kamar menjadi `terisi`.

```json
{
  "name": "Siti",
  "email": "siti@example.com",
  "phone": "08129876543",
  "password": "rahasia123",
  "roomId": 2,
  "checkInDate": "2026-12-01",
  "dueDay": 10
}
```

`dueDay` opsional (1–28), default mengikuti tanggal masuk.

### `POST /tenants/place`
Menempatkan akun penghuni yang sudah mendaftar mandiri ke kamar tanpa membuat akun baru dan tanpa mengubah kata sandinya.

```json
{
  "userId": 4,
  "roomId": 2,
  "checkInDate": "2026-12-13",
  "dueDay": 10
}
```

`userId` berasal dari `GET /tenants/unassigned`. Kamar harus `kosong`. **409** bila kamar terisi atau akun sudah punya kamar.

### `GET /tenants/:id`
Detail penghuni + data akun & kamar.

### `PUT /tenants/:id`
Ubah `name`, `phone`, dan/atau `dueDay`.

### `POST /tenants/:id/checkout`
Menutup masa tinggal (opsional `{ "checkOutDate": "YYYY-MM-DD" }`, default hari ini).
Kamar kembali `kosong`; akun login tetap aktif.
Respons menyertakan peringatan tunggakan:

```json
{
  "unpaidInvoices": [ { "id": 12, "period_month": 11, "period_year": 2026, "amount": 850000, "status": "terlambat", "due_date": "2026-11-10" } ],
  "unpaidCount": 1,
  "unpaidTotal": 850000
}
```

---

## Tagihan

### `GET /invoices?status=&month=&year=&tenantId=` — `owner`
Filter opsional: status tagihan, bulan (1–12), tahun, penghuni. Respons menyertakan `tenant_phone` untuk aksi tagih via WhatsApp.

### `POST /invoices` — `owner`
Membuat tagihan manual.

```json
{ "tenantId": 2, "periodMonth": 12, "periodYear": 2026, "amount": 850000, "dueDate": "2026-12-10" }
```

`amount` & `dueDate` opsional (otomatis dari harga kamar / `dueDay` penghuni).
**409** bila tagihan periode yang sama sudah ada.

### `POST /invoices/generate` — `owner`
Membuat tagihan periode berjalan untuk semua penghuni aktif (aman diulang) dan
menandai tagihan lewat jatuh tempo menjadi `terlambat`.

### `GET /invoices/:id` — `owner`
Detail tagihan + riwayat pembayaran.

### `GET /invoices/mine` — `tenant`
Daftar tagihan milik penghuni yang login.

---

## Pembayaran

### `POST /payments` — `tenant` (multipart/form-data)
Unggah bukti transfer.

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `invoiceId` | teks | ID tagihan |
| `proof` | berkas | JPG/PNG/PDF, maks **2 MB** (magic bytes dicek) |
| `note` | teks | opsional, maks 500 karakter |

Tagihan berubah menjadi `menunggu_konfirmasi`. **409** bila sudah ada bukti
`menunggu` atau tagihan sudah `lunas`.

### `GET /payments/mine` — `tenant`
Riwayat pembayaran milik penghuni.

### `GET /payments/:id/proof` — `owner` atau pemilik pembayaran
Mengirim berkas bukti (inline). Penghuni hanya boleh mengakses miliknya.

### `GET /payments?status=menunggu|dikonfirmasi|ditolak&invoiceId=` — `owner`
Daftar pembayaran.

### `POST /payments/cash` — `owner`
Catat pembayaran tunai (langsung terkonfirmasi, tagihan `lunas`).

```json
{ "invoiceId": 12, "note": "Diterima di tempat" }
```

### `GET /payments/:id` — `owner`
Detail pembayaran.

### `POST /payments/:id/confirm` — `owner`
Konfirmasi bukti → tagihan `lunas`.

### `POST /payments/:id/reject` — `owner`

```json
{ "reason": "Bukti tidak terbaca" }
```

Status `ditolak`; tagihan kembali `belum_bayar`/`terlambat` dan penghuni dapat
mengunggah ulang.

---

## Dashboard (khusus `owner`)

### `GET /dashboard`
Ringkasan kondisi kos pemilik.

```json
{
  "period": { "month": 12, "year": 2026 },
  "incomeThisMonth": 850000,
  "unpaid": { "count": 1, "amount": 850000 },
  "rooms": { "total": 3, "occupied": 2, "empty": 1 },
  "pendingPayments": [ { "payment_id": 15, "invoice_id": 47, "tenant_name": "Siti", "room_number": "B1", "amount": 900000, "created_at": "..." } ],
  "pendingCount": 1,
  "delinquents": [ { "tenant_id": 1, "tenant_name": "Budi", "phone": "0812...", "room_number": "A1", "overdue_count": 1, "overdue_amount": 850000, "oldest_due": "2026-11-10", "oldest_days": 30 } ],
  "delinquentCount": 1,
  "exitedWithDebt": [],
  "exitedWithDebtCount": 0
}
```

- `incomeThisMonth`: total tagihan **lunas** periode bulan berjalan (WIB).
- `unpaid`: tagihan `belum_bayar` + `terlambat`.
- `delinquents`: penunggak **aktif** (penghuni `aktif` dengan tagihan `terlambat`).
- `exitedWithDebt`: tunggakan **historis** dari penghuni yang sudah `keluar`.
- `pendingPayments`: bukti menunggu konfirmasi.

---

## Contoh cepat (curl)

```bash
# Login pemilik
TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"demo@kost.test","password":"password123"}' | jq -r .data.token)

# Dashboard
curl -s http://localhost:3000/api/dashboard -H "Authorization: Bearer $TOKEN" | jq

# Unggah bukti (penghuni)
curl -X POST http://localhost:3000/api/payments \
  -H "Authorization: Bearer $TOKEN_PENGHUNI" \
  -F invoiceId=47 -F 'note=Transfer BCA' -F 'proof=@bukti.png'
```
