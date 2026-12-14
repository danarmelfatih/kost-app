PRD MVP: Aplikasi Manajemen Kos Online
Product Requirements Document • Project Akhir QODR • Versi 1.0 • Desember 2026
1. Ringkasan Produk
Aplikasi web untuk membantu pemilik kos mengelola kamar, penghuni, tagihan bulanan,
pembayaran, dan penagihan secara online, menggantikan pencatatan manual di buku atau
chat WhatsApp. Penghuni mendapat portal sederhana untuk melihat tagihan dan
mengirim bukti pembayaran.
Jenis project: Product-based (berpotensi dikembangkan menjadi SaaS untuk banyak
pemilik kos).
Target level pencapaian: Level 2 (Validated Product), dengan upaya menuju Level 3 jika
ada traksi awal.
2. Problem Statement
Pemilik kos skala kecil dan menengah umumnya masih mencatat data penghuni, jatuh
tempo, dan pembayaran secara manual. Akibatnya:
Sulit memantau siapa yang sudah dan belum membayar.
Penagihan dilakukan manual satu per satu, memakan waktu dan terasa canggung bagi
pemilik.
Bukti pembayaran tersebar di chat, mudah hilang atau tertukar.
Pemilik tidak punya gambaran cepat tentang pemasukan bulanan dan kamar kosong.
Penghuni tidak punya catatan resmi tentang riwayat pembayarannya.
Pernyataan masalah: Pemilik kos dengan 5–30 kamar membutuhkan cara yang mudah
untuk mencatat, menagih, dan memantau pembayaran sewa, karena pencatatan manual
menyebabkan tunggakan sulit terlacak dan menyita waktu.
Catatan: pernyataan ini harus divalidasi lewat wawancara dengan minimal 2–3 pemilik
kos sebelum development dimulai (hasil wawancara dilampirkan di dokumen Validasi
Kebutuhan).
1 / 12
3. Target Pengguna
4. Tujuan dan Metrik Keberhasilan
Tujuan
1. Pemilik kos dapat mengelola kamar, penghuni, dan tagihan dalam satu aplikasi.
2. Tagihan bulanan dibuat otomatis tanpa input manual berulang.
3. Proses pembayaran dan konfirmasi tercatat rapi dan dapat dilacak.
4. Pemilik memperoleh gambaran kondisi kos secara real-time lewat dashboard.
Metrik keberhasilan (sesuai ketentuan project akhir)
Peran Deskripsi Kebutuhan utama
Pemilik Kos
(Admin)
Pemilik atau pengelola kos 5–30
kamar, masih mencatat manual. Tidak
harus melek teknologi.
Memantau tagihan, tunggakan,
dan pemasukan dengan cepat;
menagih tanpa repot.
Penghuni Anak kos (mahasiswa/pekerja) yang
membayar sewa bulanan.
Tahu jumlah dan jatuh tempo
tagihan, membayar dengan
mudah, punya bukti bayar.
Metrik Target
Pengguna nyata di luar tim developer Minimal 3 (idealnya 1–2 pemilik kos +
penghuninya)
Pengguna yang menjalankan fungsi
utama
Minimal 1 pemilik membuat tagihan dan
mengonfirmasi pembayaran nyata
Perbaikan berdasarkan feedback Minimal 1 perbaikan terdokumentasi di
changelog
Ketersediaan aplikasi Live di domain publik dengan HTTPS
Bug kritis pada fungsi utama 0
2 / 12
5. Ruang Lingkup MVP
Termasuk (In Scope)
1. Manajemen kamar dan penghuni
2. Tagihan otomatis
3. Pembayaran online (versi sederhana: upload bukti transfer + konfirmasi pemilik)
4. Penagihan dan pengingat
5. Dashboard pemilik
6. Portal penghuni
Tidak Termasuk (Out of Scope, untuk pengembangan berikutnya)
Integrasi payment gateway otomatis (Midtrans/Xendit)
Tagihan listrik/air/laundry per meteran
Keluhan/perbaikan, pengumuman, kontrak, dan deposit
Laporan keuangan export PDF/Excel
Multi-kos untuk satu pemilik dan multi-tenant SaaS penuh
Aplikasi mobile native
6. User Stories
Pemilik Kos
Metrik Target
Perbandingan waktu penagihan Waktu mengecek status pembayaran lebih
singkat dibanding cara lama (diukur lewat
wawancara user)
ID User Story Prioritas
P-01 Sebagai pemilik, saya ingin login dengan aman agar
data kos saya terlindungi.
Wajib
3 / 12
Penghuni
ID User Story Prioritas
P-02 Sebagai pemilik, saya ingin menambah, mengubah,
dan menghapus data kamar (nomor, harga, status).
Wajib
P-03 Sebagai pemilik, saya ingin mendaftarkan penghuni
ke sebuah kamar beserta tanggal masuk dan
tanggal jatuh tempo.
Wajib
P-04 Sebagai pemilik, saya ingin tagihan bulanan dibuat
otomatis agar tidak perlu membuatnya manual.
Wajib
P-05 Sebagai pemilik, saya ingin melihat bukti
pembayaran dan mengonfirmasi atau menolaknya.
Wajib
P-06 Sebagai pemilik, saya ingin melihat daftar penghuni
yang menunggak.
Wajib
P-07 Sebagai pemilik, saya ingin pengingat pembayaran
terkirim otomatis ke penghuni.
Wajib
P-08 Sebagai pemilik, saya ingin dashboard yang
menampilkan pemasukan bulan ini, tunggakan, dan
kamar kosong.
Wajib
P-09 Sebagai pemilik, saya ingin mencatat pembayaran
tunai secara manual.
Disarankan
ID User Story Prioritas
H-01 Sebagai penghuni, saya ingin login ke portal
dengan akun saya.
Wajib
H-02 Sebagai penghuni, saya ingin melihat tagihan aktif,
nominal, dan jatuh tempo.
Wajib
H-03 Sebagai penghuni, saya ingin mengunggah bukti
transfer.
Wajib
H-04 Sebagai penghuni, saya ingin melihat riwayat
pembayaran dan status konfirmasinya.
Wajib
4 / 12
7. Kebutuhan Fungsional
FR-1 Autentikasi dan Otorisasi
Registrasi dan login pemilik; akun penghuni dibuat oleh pemilik (dengan password
awal yang dapat diganti).
Password disimpan dengan hashing (bcrypt/argon2).
Dua role: owner dan tenant . Penghuni hanya dapat mengakses data miliknya sendiri;
pemilik hanya dapat mengakses data kosnya.
Sesi menggunakan token (JWT) atau session cookie yang aman, dengan logout.
FR-2 Manajemen Kamar dan Penghuni
CRUD kamar: nomor/nama kamar, tipe, harga sewa per bulan, fasilitas (teks), status
( kosong / terisi ).
CRUD penghuni: nama, nomor WhatsApp, email, kamar, tanggal masuk, tanggal jatuh
tempo (tanggal tagihan tiap bulan), status ( aktif / keluar ).
Status kamar otomatis berubah menjadi terisi saat penghuni ditetapkan, dan
kosong saat penghuni keluar.
Satu kamar hanya dapat memiliki satu penghuni aktif (validasi di backend).
Pencarian dan filter berdasarkan nama atau status.
FR-3 Tagihan Otomatis
Sistem membuat tagihan bulanan untuk setiap penghuni aktif melalui scheduled job
(cron) sesuai tanggal jatuh tempo.
Setiap tagihan memuat: penghuni, kamar, periode (bulan/tahun), nominal, tanggal
jatuh tempo, status.
Status tagihan: belum_bayar , menunggu_konfirmasi , lunas , terlambat .
Status otomatis menjadi terlambat jika melewati jatuh tempo tanpa pelunasan.
Tidak boleh ada tagihan ganda untuk penghuni dan periode yang sama.
ID User Story Prioritas
H-05 Sebagai penghuni, saya ingin menerima pengingat
sebelum jatuh tempo.
Wajib
5 / 12
Pemilik dapat membuat tagihan manual jika diperlukan.
FR-4 Pembayaran
Penghuni mengunggah bukti transfer (format JPG/PNG/PDF, ukuran maksimal
ditentukan, misalnya 2 MB) dan mengisi catatan opsional.
Status tagihan berubah menjadi menunggu_konfirmasi .
Pemilik meninjau bukti, lalu konfirmasi (status lunas ) atau tolak dengan alasan
(status kembali belum_bayar ).
Pemilik dapat mencatat pembayaran tunai secara manual.
Semua pembayaran tersimpan sebagai riwayat dengan waktu dan petugas yang
mengonfirmasi.
Validasi file dilakukan di backend (tipe dan ukuran).
FR-5 Penagihan dan Pengingat
Pengingat otomatis dikirim ke penghuni: H-3 sebelum jatuh tempo, pada hari jatuh
tempo, dan H+1 dan seterusnya selama menunggak (jadwal dapat dikonfigurasi
sederhana).
Kanal utama: email. Untuk WhatsApp, MVP menyediakan tombol "Tagih via
WhatsApp" yang membuka tautan wa.me dengan pesan tagihan yang sudah terisi
(tanpa biaya API). Integrasi WhatsApp API otomatis masuk pengembangan
berikutnya.
Setiap pengingat tercatat di log (waktu, penerima, status kirim).
FR-6 Dashboard Pemilik
Total pemasukan bulan berjalan (dari tagihan lunas ).
Total tagihan belum dibayar dan jumlah penghuni menunggak.
Jumlah kamar terisi dibanding kamar kosong.
Daftar penghuni yang menunggak, beserta aksi cepat (tagih via WhatsApp).
Daftar bukti pembayaran yang menunggu konfirmasi.
FR-7 Portal Penghuni
Beranda: tagihan aktif, nominal, jatuh tempo, dan status.
Form upload bukti pembayaran.
6 / 12
Riwayat pembayaran lengkap dengan status.
Informasi rekening tujuan transfer yang diatur pemilik.
Ganti password.
8. Kebutuhan Non-Fungsional
9. Alur Pengguna Utama
Alur 1: Siklus tagihan bulanan
1. Pemilik mendaftarkan kamar dan penghuni (sekali di awal).
2. Pada tanggal jatuh tempo, sistem membuat tagihan otomatis.
3. Sistem mengirim pengingat ke penghuni.
Aspek Kebutuhan
Keamanan Password di-hash; validasi input di backend;
proteksi SQL injection (query berparameter);
credential hanya di environment variable;
pembatasan akses berdasarkan role; CORS dan
rate limiting dasar pada endpoint login.
Performa Halaman utama termuat dalam kurang dari 3 detik
pada koneksi seluler normal.
Ketersediaan Container otomatis restart saat gagal ( restart:
unless-stopped ).
Usability Responsif untuk ponsel (mayoritas pengguna
mengakses lewat HP); bahasa Indonesia; alur
utama maksimal 3 langkah.
Keandalan data Backup database terjadwal (pg_dump harian) dan
prosedur restore terdokumentasi.
Observabilitas Logging dasar untuk error, login, dan scheduled
job.
Privasi Data pribadi penghuni hanya digunakan untuk
keperluan pengelolaan kos dengan persetujuan.
7 / 12
4. Penghuni login, melihat tagihan, mentransfer, lalu mengunggah bukti.
5. Pemilik menerima notifikasi di dashboard, memeriksa bukti, lalu konfirmasi.
6. Tagihan berstatus lunas ; dashboard dan riwayat ikut diperbarui.
Alur 2: Menagih penunggak
1. Pemilik membuka dashboard dan melihat daftar penunggak.
2. Pemilik menekan "Tagih via WhatsApp" atau menunggu pengingat otomatis.
3. Penghuni membayar dan mengunggah bukti, lalu kembali ke Alur 1 langkah 5.
10. Rancangan Data (Draft ERD)
Relasi: satu owner memiliki banyak properties ; satu property memiliki banyak rooms ;
satu room memiliki satu penghuni aktif pada satu waktu; satu tenant memiliki banyak
invoices ; satu invoice memiliki satu atau lebih payments (misalnya jika bukti pertama
ditolak).
Tabel Kolom utama
users id, name, email, phone, password_hash, role
( owner / tenant ), created_at
properties id, owner_id (FK users), name, address,
bank_name, bank_account, account_holder
rooms id, property_id (FK), room_number, room_type,
price, facilities, status ( kosong / terisi )
tenants id, user_id (FK users), room_id (FK), check_in_date,
due_day, status ( aktif / keluar ), check_out_date
invoices id, tenant_id (FK), room_id (FK), period_month,
period_year, amount, due_date, status, created_at
(unik: tenant_id + period)
payments id, invoice_id (FK), method ( transfer / tunai ),
proof_file_path, note, status
( menunggu / dikonfirmasi / ditolak ),
rejection_reason, confirmed_by (FK users),
confirmed_at, created_at
reminder_logs id, invoice_id (FK), channel, sent_at, status
8 / 12
Struktur properties disiapkan sejak awal agar pengembangan multi-kos kelak tidak
membutuhkan perombakan besar, meskipun MVP hanya menggunakan satu properti
per pemilik.
11. Tech Stack dan Arsitektur
Asumsi: Express (Bun) menjadi satu-satunya backend. PHP tidak digunakan di MVP
agar arsitektur tetap sederhana dan mudah dipertanggungjawabkan saat presentasi.
Jika ingin memakai PHP untuk bagian tertentu, mohon dikonfirmasi.
Arsitektur singkat: Browser → Nginx (HTTPS) → file statis frontend dan API Express
(Bun) → PostgreSQL. Pengiriman email dan penjadwalan berjalan di dalam service
backend.
12. Deployment dan Infrastruktur
Seluruh service berjalan dengan Docker Compose (service: web/nginx , api , db ) di
VPS production.
Domain sendiri dengan DNS yang mengarah ke VPS, serta HTTPS/SSL (Let's Encrypt).
Konfigurasi sensitif melalui environment variable ( .env tidak masuk repository).
Firewall aktif (hanya port 80, 443, dan SSH yang terbuka).
Backup database harian dengan pg_dump terjadwal dan penyimpanan di luar
container.
Lapisan Teknologi Peran
Frontend HTML, CSS, JavaScript Antarmuka pemilik dan penghuni,
responsif untuk ponsel
Backend / API Express dijalankan dengan
Bun
RESTAPI, autentikasi, logika bisnis,
validasi, scheduled job
Database PostgreSQL Penyimpanan data utama
Server
tambahan
Nginx (reverse proxy) HTTPS, penyajian file statis, proxy ke API
Infrastruktur Docker dan Docker Compose
di VPS
Deployment production
9 / 12
Auto-restart container saat gagal.
Dokumentasi langkah deploy ulang tersedia di repository.
13. Rencana Validasi Real User
1. Discover: wawancarai minimal 2–3 pemilik kos tentang cara mencatat, kesulitan
penagihan, dan jumlah penunggak.
2. Rekrut pengguna: minimal 1 pemilik kos bersedia mencoba beserta sebagian
penghuninya (total minimal 3 pengguna nyata di luar tim).
3. Pakai untuk transaksi nyata: minimal satu siklus tagihan (pembuatan tagihan, bayar,
konfirmasi) dijalankan.
4. Kumpulkan feedback lewat wawancara singkat atau formulir setelah pemakaian.
5. Perbaiki minimal satu hal berdasarkan feedback dan catat di changelog.
6. Dokumentasikan bukti: screenshot aktivitas, data tagihan/pembayaran (data pribadi
disamarkan), dan catatan feedback.
14. Risiko dan Mitigasi
Risiko Dampak Mitigasi
Pemilik kos sulit diajak
mencoba
Gagal syarat real user Mulai pendekatan sejak awal
lewat kenalan; tawarkan bantuan
input data awal.
Penghuni enggan memakai
portal
Alur pembayaran tidak
tervalidasi
Sediakan opsi pemilik mencatat
pembayaran manual; permudah
login.
Ruang lingkup membengkak Fitur inti tidak selesai Pegang batas MVP; fitur lain
masuk backlog.
Pengiriman email gagal atau
masuk spam
Pengingat tidak sampai Gunakan SMTP terpercaya,
sediakan tombol WhatsApp
manual sebagai cadangan.
Kesalahan konfigurasi
VPS/SSL
Aplikasi tidak live Uji deployment lebih awal, jangan
menunggu aplikasi selesai.
10 / 12
15. Rencana Pengerjaan
Disarankan melakukan deployment awal (aplikasi sederhana di VPS dengan domain
dan HTTPS) pada tahap Design/Develop awal, agar risiko infrastruktur terdeteksi
sejak dini.
16. Kriteria Penerimaan (Definition of Done)
Risiko Dampak Mitigasi
Kehilangan data Kepercayaan pengguna
turun
Backup harian dan uji restore.
Data pribadi penghuni bocor Masalah keamanan dan
etika
Pembatasan akses role, tanpa
credential di repository, izin
penggunaan data.
Tahap Aktivitas Output
Discover Wawancara calon user, finalisasi problem
statement
Catatan validasi
kebutuhan
Design Requirement final, wireframe, ERD Wireframe dan ERD
Develop Auth, kamar/penghuni, tagihan, pembayaran,
pengingat, dashboard, portal penghuni
Source code di GitHub
Deploy Docker, VPS, domain, SSL, backup URL production aktif
Validate Real user memakai aplikasi Bukti penggunaan
Improve Feedback dan perbaikan Changelog
Present Demo dan pertanggungjawaban kode Presentasi akhir
Pemilik dapat login, mengelola kamar dan penghuni, serta tagihan terbentuk otomatis.
Penghuni dapat login, melihat tagihan, dan mengunggah bukti bayar.
Pemilik dapat mengonfirmasi atau menolak pembayaran dan status tagihan berubah
dengan benar.
Pengingat otomatis terkirim dan tercatat di log.
11 / 12
17. Deliverables Terkait
Dokumen ini melengkapi deliverables project akhir QODR: problem statement, validasi
kebutuhan, requirement, UI/UX design, database design, source code, aplikasi production,
konfigurasi Docker, testing, bukti real user, feedback dan changelog, serta dokumentasi.
Dashboard menampilkan pemasukan, tunggakan, dan kamar kosong dengan data
akurat.
Validasi input dan error handling berjalan di backend; tidak ada bug kritis pada fungsi
utama.
Aplikasi live di domain publik dengan HTTPS, berjalan di Docker, dengan backup dan
auto-restart.
Minimal 3 pengguna nyata, 1 siklus transaksi nyata, dan minimal 1 perbaikan dari
feedback.
README, dokumentasi deployment, ERD, dan panduan pengguna tersedia di GitHub.
Developer mampu menjelaskan seluruh kode yang dibuat.
12 / 12