-- =============================================================
-- FILE   : scripts/seed-demo.sql
-- FUNGSI : Mengisi data demo yang konsisten (owner, 3 kamar,
--          2 penghuni, tagihan Des 2026, 1 lunas + 1 menunggu).
-- CARA   : sh scripts/seed-demo.sh   (pipa ke psql di container db)
-- CATATAN: Menghapus data tabel aplikasi (BUKAN volume) lalu mengisi ulang.
--          Hanya menyentuh DATA, tidak mengubah struktur/tabel/migrasi.
-- =============================================================

BEGIN;

-- 1) Bersihkan data aplikasi (schema_migrations TIDAK disentuh)
TRUNCATE payments, reminder_logs, invoices, tenants, rooms, properties, users
  RESTART IDENTITY CASCADE;

-- 2) Akun (password: password123)
INSERT INTO users (name, email, phone, password_hash, role) VALUES
  ('Demo Owner', 'demo@kost.test', '081200000001',
   '$2b$10$hN1LjEZtb1YDVVhJGmhOW.3Zms6JKlEV/3KlOD4y6L133NzaZfYB2', 'owner'),
  ('Budi', 'budi@kost.test', '087727747526',
   '$2b$10$hN1LjEZtb1YDVVhJGmhOW.3Zms6JKlEV/3KlOD4y6L133NzaZfYB2', 'tenant'),
  ('Siti', 'siti@kost.test', '087727747526',
   '$2b$10$hN1LjEZtb1YDVVhJGmhOW.3Zms6JKlEV/3KlOD4y6L133NzaZfYB2', 'tenant');

-- 3) Properti milik owner
INSERT INTO properties (owner_id, name, address, bank_name, bank_account, account_holder)
SELECT id, 'Kos Test', 'Jl. Contoh No. 1', 'BCA', '1234567890', 'Demo Owner'
FROM users WHERE email = 'demo@kost.test';

-- 4) Kamar (A1/A2 harga 800rb, B1 900rb; A2 kosong)
INSERT INTO rooms (property_id, room_number, room_type, price, facilities, status)
SELECT p.id, v.room_number, 'standar', v.price, v.facilities, v.status
FROM properties p
CROSS JOIN (VALUES
  ('A1', 800000, 'Kasur, Lemari',     'terisi'),
  ('A2', 800000, 'Kasur, Lemari',     'kosong'),
  ('B1', 900000, 'Kasur, Lemari, AC', 'terisi')
) AS v(room_number, price, facilities, status)
WHERE p.name = 'Kos Test';

-- 5) Penghuni: Budi di A1, Siti di B1
INSERT INTO tenants (user_id, room_id, check_in_date, due_day, status)
SELECT u.id, r.id, DATE '2026-12-01', 10, 'aktif'
FROM users u JOIN rooms r ON r.room_number = 'A1'
WHERE u.email = 'budi@kost.test';

INSERT INTO tenants (user_id, room_id, check_in_date, due_day, status)
SELECT u.id, r.id, DATE '2026-12-01', 10, 'aktif'
FROM users u JOIN rooms r ON r.room_number = 'B1'
WHERE u.email = 'siti@kost.test';

-- 6) Tagihan Desember 2026
INSERT INTO invoices (tenant_id, room_id, period_month, period_year, amount, due_date, status)
SELECT t.id, t.room_id, 12, 2026, r.price, DATE '2026-12-10', 'lunas'
FROM tenants t
JOIN rooms r ON r.id = t.room_id
JOIN users u ON u.id = t.user_id
WHERE u.email = 'budi@kost.test';

INSERT INTO invoices (tenant_id, room_id, period_month, period_year, amount, due_date, status)
SELECT t.id, t.room_id, 12, 2026, r.price, DATE '2026-12-10', 'menunggu_konfirmasi'
FROM tenants t
JOIN rooms r ON r.id = t.room_id
JOIN users u ON u.id = t.user_id
WHERE u.email = 'siti@kost.test';

-- 7) Pembayaran: Budi lunas tunai (dikonfirmasi owner)
INSERT INTO payments (invoice_id, method, amount, status, confirmed_by, confirmed_at)
SELECT i.id, 'tunai', i.amount, 'dikonfirmasi',
       (SELECT id FROM users WHERE email = 'demo@kost.test'), now()
FROM invoices i
JOIN tenants t ON t.id = i.tenant_id
JOIN users ut ON ut.id = t.user_id
WHERE ut.email = 'budi@kost.test' AND i.period_year = 2026 AND i.period_month = 12;

-- 8) Pembayaran: Siti transfer menunggu konfirmasi
INSERT INTO payments (invoice_id, method, amount, proof_file_path, status)
SELECT i.id, 'transfer', i.amount, 'seed-demo-bukti.png', 'menunggu'
FROM invoices i
JOIN tenants t ON t.id = i.tenant_id
JOIN users u ON u.id = t.user_id
WHERE u.email = 'siti@kost.test' AND i.period_year = 2026 AND i.period_month = 12;

COMMIT;
