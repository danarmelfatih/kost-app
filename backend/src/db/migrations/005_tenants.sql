-- =============================================================
-- FILE   : 005_tenants.sql
-- FUNGSI : Penghuni yang menempati kamar. Satu baris = satu masa tinggal.
--          Terhubung ke akun login (users) dan kamar (rooms).
-- DIPAKAI : modul tenants, generator tagihan (jobs/generateInvoices.js)
-- =============================================================

CREATE TABLE tenants (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id        BIGINT   NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  room_id        BIGINT   NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  check_in_date  DATE     NOT NULL,
  -- Tanggal jatuh tempo tiap bulan (1-28 agar valid di semua bulan, termasuk Februari)
  due_day        SMALLINT NOT NULL CHECK (due_day BETWEEN 1 AND 28),
  status         VARCHAR(10) NOT NULL DEFAULT 'aktif'
                 CHECK (status IN ('aktif', 'keluar')),
  check_out_date DATE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Tanggal keluar tidak boleh sebelum tanggal masuk
  CONSTRAINT tenants_dates_valid
    CHECK (check_out_date IS NULL OR check_out_date >= check_in_date)
);

-- ATURAN BISNIS: satu kamar hanya boleh punya SATU penghuni aktif.
-- Index unik parsial: berlaku hanya untuk baris yang statusnya 'aktif',
-- jadi penghuni lama yang sudah 'keluar' tidak menghalangi penghuni baru.
CREATE UNIQUE INDEX tenants_one_active_per_room
  ON tenants (room_id) WHERE status = 'aktif';

-- Satu akun hanya boleh jadi penghuni aktif di satu kamar
CREATE UNIQUE INDEX tenants_one_active_per_user
  ON tenants (user_id) WHERE status = 'aktif';

CREATE TRIGGER tenants_set_updated_at
  BEFORE UPDATE ON tenants
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();