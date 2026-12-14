-- =============================================================
-- FILE   : 008_payments_constraints.sql
-- FUNGSI : Aturan tambahan tabel payments, dijaga langsung oleh database
--          agar tetap benar walau ada dua request bersamaan:
--          (1) satu tagihan hanya boleh punya SATU bukti berstatus 'menunggu'
--          (2) satu tagihan hanya boleh punya SATU pembayaran 'dikonfirmasi'
--          Index unik parsial: hanya berlaku untuk baris berstatus tertentu,
--          jadi bukti yang sudah 'ditolak' tidak menghalangi unggahan baru.
-- DIJALANKAN OLEH : db/migrate.js (`bun run migrate`)
-- =============================================================

CREATE UNIQUE INDEX payments_one_pending_per_invoice
  ON payments (invoice_id) WHERE status = 'menunggu';

CREATE UNIQUE INDEX payments_one_confirmed_per_invoice
  ON payments (invoice_id) WHERE status = 'dikonfirmasi';