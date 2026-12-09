-- =============================================================
-- FILE   : 007_payments_and_reminders.sql
-- FUNGSI : (1) payments       : bukti bayar & hasil konfirmasi pemilik
--          (2) reminder_logs  : catatan pengingat yang sudah dikirim
-- DIPAKAI : modul payments, jobs/sendReminders.js
-- =============================================================

CREATE TABLE payments (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  invoice_id       BIGINT        NOT NULL REFERENCES invoices(id) ON DELETE RESTRICT,
  method           VARCHAR(10)   NOT NULL CHECK (method IN ('transfer', 'tunai')),
  amount           NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  proof_file_path  TEXT,                       -- lokasi file bukti di folder uploads/
  note             TEXT,                       -- catatan dari penghuni (opsional)
  status           VARCHAR(15)   NOT NULL DEFAULT 'menunggu'
                   CHECK (status IN ('menunggu', 'dikonfirmasi', 'ditolak')),
  rejection_reason TEXT,                       -- diisi pemilik jika ditolak
  confirmed_by     BIGINT REFERENCES users(id) ON DELETE SET NULL,
  confirmed_at     TIMESTAMPTZ,
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
  -- Pembayaran transfer wajib punya bukti; tunai dicatat pemilik tanpa bukti
  CONSTRAINT payments_proof_required
    CHECK (method <> 'transfer' OR proof_file_path IS NOT NULL),
  -- Jika ditolak, alasan wajib diisi
  CONSTRAINT payments_reject_reason
    CHECK (status <> 'ditolak' OR rejection_reason IS NOT NULL)
);

CREATE INDEX payments_invoice_idx ON payments (invoice_id);
CREATE INDEX payments_status_idx  ON payments (status);

CREATE TABLE reminder_logs (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  invoice_id    BIGINT      NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  channel       VARCHAR(15) NOT NULL CHECK (channel IN ('email', 'whatsapp')),
  status        VARCHAR(10) NOT NULL CHECK (status IN ('terkirim', 'gagal')),
  error_message TEXT,                          -- diisi jika gagal kirim
  sent_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX reminder_logs_invoice_idx ON reminder_logs (invoice_id);