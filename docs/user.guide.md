# Panduan Pengguna

Aplikasi manajemen kos dengan dua peran: **Pemilik** dan **Penghuni**.
Akses lewat browser (disarankan Chrome/Edge/Firefox terbaru). Tampilan
menyesuaikan ukuran layar (ponsel maupun desktop).

## Masuk & mendaftar

- Buka alamat aplikasi, lalu halaman **Masuk**.
- Pemilik baru: hubungi admin / gunakan `POST /api/auth/register` sekali untuk
  membuat akun pemilik beserta kos pertamanya. Setelah itu login seperti biasa.
- Akun penghuni dibuat oleh pemilik saat menambah penghuni (email + kata sandi
  awal diberikan ke penghuni).
- Lupa kata sandi? Minta pemilik membuat ulang akun, atau ubah lewat menu
  **Pengaturan → Ubah kata sandi** bila masih ingat sandi lama.

---

## Untuk Pemilik Kos

### 1. Dashboard
Menampilkan ringkasan bulan ini:

- **Pemasukan** (dari tagihan berstatus *lunas*).
- **Kamar** terisi / kosong / total.
- **Belum dibayar** dan jumlah **menunggu konfirmasi**.
- **Penunggak aktif** (penghuni yang masih tinggal) dan **tunggakan historis**
  (penghuni yang sudah keluar tetapi masih berutang).
- Tombol **Ingatkan via WhatsApp** pada daftar tunggakan (membuka WhatsApp dengan
  pesan siap kirim).

### 2. Kamar
- **Tambah kamar**: isi nomor kamar, harga sewa per bulan, tipe & fasilitas
  (opsional).
- Status kamar **otomatis**: `kosong` saat belum ada penghuni, `terisi` setelah
  penghuni masuk.
- **Ubah** data kamar kapan saja (kecuali status).
- **Hapus** kamar hanya jika kosong dan belum punya riwayat; jika tidak, sistem
  menolak (pesan 409).

### 3. Penghuni
- **Tambah penghuni**: isi nama, email, nomor HP, kata sandi awal, pilih kamar,
  tanggal masuk, dan tanggal jatuh tempo (1–28). Kamar langsung menjadi terisi.
- **Ubah** nama/HP/tanggal jatuh tempo.
- **Checkout**: isi tanggal keluar (default hari ini). Kamar kembali kosong dan
  akun penghuni tetap bisa login (hanya melihat riwayat). Jika masih ada
  tunggakan, aplikasi menampilkan peringatan beserta jumlahnya.
- Satu kamar hanya boleh diisi satu penghuni aktif pada satu waktu.

### 4. Tagihan
- **Buat tagihan** manual: pilih penghuni, bulan & tahun, nominal (opsional,
  default harga kamar), tanggal jatuh tempo (opsional, default tanggal jatuh
  tempo penghuni).
- **Buat tagihan bulan ini** (tombol generate): membuat tagihan periode berjalan
  untuk semua penghuni aktif sekaligus; aman ditekan berulang (tidak dobel).
- Status tagihan: `belum_bayar`, `menunggu_konfirmasi` (setelah penghuni kirim
  bukti), `lunas`, `terlambat` (lewat jatuh tempo).
- Satu penghuni hanya punya satu tagihan per bulan.

### 5. Pembayaran
- **Menunggu konfirmasi**: buka bukti (klik **Lihat bukti**), lalu **Konfirmasi**
  (tagihan menjadi lunas) atau **Tolak** dengan alasan (penghuni dapat mengunggah
  ulang).
- **Catat tunai**: untuk pembayaran tunai, pilih tagihan lalu catat; langsung
  lunas tanpa bukti.
- Filter daftar berdasarkan status.

### 6. Pengaturan
- Lihat data akun dan ubah kata sandi.

---

## Untuk Penghuni

### 1. Beranda
Melihat tagihan aktif, status pembayaran, dan total tunggakan. Data kos, kamar,
dan status hunian ditampilkan di sini.

### 2. Kirim bukti bayar
1. Buka menu **Bayar**.
2. Pilih tagihan yang ingin dibayar.
3. Unggah bukti transfer (JPG/PNG/PDF, maks **2 MB**), tambahkan catatan
   (opsional), lalu kirim.
4. Status menjadi **Menunggu konfirmasi** sampai pemilik memeriksa.
   Jika ditolak, alasan tampil dan Anda bisa mengunggah ulang.

### 3. Riwayat
Daftar seluruh tagihan dan pembayaran beserta statusnya.

### 4. Profil
Data akun dan kamar; ubah kata sandi lewat **Pengaturan**.

---

## Pertanyaan umum

**Kenapa tidak bisa membayar tagihan?**
Mungkin status sudah *lunas* atau sudah ada bukti yang sedang *menunggu
konfirmasi*. Tunggu keputusan pemilik atau unggah ulang setelah ditolak.

**Kenapa unggahan bukti gagal?**
Pastikan format JPG/PNG/PDF asli dan ukuran ≤ 2 MB. File yang ekstensinya diubah
tetapi isinya bukan gambar/PDF akan ditolak.

**Kenapa tombol hapus kamar tidak bisa?**
Kamar masih terisi atau punya riwayat tagihan/penghuni. Kosongkan dulu (checkout
penghuni).

**Saya sudah checkout, kok masih muncul di tunggakan?**
Tunggakan penghuni yang sudah keluar tampil di bagian **tunggakan historis**,
terpisah dari penunggak aktif, agar tetap bisa ditagih.

**Apakah data aman?**
Password disimpan terenkripsi (bcrypt), akses dibatasi per peran, dan upload
divalidasi isinya. Di produksi, akses memakai HTTPS.

---

## Akun demo (lingkungan pengembangan)

| Peran | Email | Kata sandi |
| --- | --- | --- |
| Pemilik | `demo@kost.test` | `password123` |
| Penghuni | `budi@kost.test` | `password123` |
| Penghuni | `siti@kost.test` | `password123` |

> Akun demo hanya ada di database pengembangan, tidak dibuat di produksi.
