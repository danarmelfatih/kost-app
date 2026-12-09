-- =============================================================
-- FILE   : 006_invoices.sql
-- FUNGSI : Tagihan bulanan per penghuni. Dibuat otomatis oleh cron
--          (jobs/generateInvoices.js) atau manual oleh pemilik.
-- DIPAKAI : modul invoices, dashboard (pemasukan/tunggakan), portal penghuni
-- =============================================================

CREATE TABLE invoices (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id    BIGINT        NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  room_id      BIGINT        NOT NULL REFERENCES rooms(id)   ON DELETE RESTRICT,
  period_month SMALLINT      NOT NULL CHECK (period_month BETWEEN 1 AND 12),
  period_year  SMALLINT      NOT NULL CHECK (period_year >= 2024),
  amount       NUMERIC(12,2) NOT NULL CHECK (amount >= 0), -- nominal dikunci saat tagihan dibuat
  due_date     DATE          NOT NULL,
  status       VARCHAR(20)   NOT NULL DEFAULT 'belum_bayar'
               CHECK (status IN ('belum_bayar', 'menunggu_konfirmasi', 'lunas', 'terlambat')),
  created_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
  -- ATURAN BISNIS: tidak boleh ada tagihan ganda untuk penghuni + bulan yang sama.
  -- Ini juga membuat cron aman dijalankan ulang (tidak membuat duplikat).
  CONSTRAINT invoices_period_unique UNIQUE (tenant_id, period_month, period_year)
);

-- Mempercepat query yang paling sering: daftar tagihan berdasarkan status & jatuh tempo
CREATE INDEX invoices_status_due_idx ON invoices (status, due_date);

CREATE TRIGGER invoices_set_updated_at
  BEFORE UPDATE ON invoices
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();