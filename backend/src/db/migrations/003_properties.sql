-- =============================================================
-- FILE   : 003_properties.sql
-- FUNGSI : Data kos milik pemilik, termasuk rekening tujuan transfer
--          yang ditampilkan ke penghuni di portal.
-- CATATAN: MVP memakai 1 properti per pemilik, tapi tabel dipisah
--          sejak awal agar fitur multi-kos nanti tidak perlu perombakan.
-- =============================================================

CREATE TABLE properties (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id       BIGINT       NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  name           VARCHAR(120) NOT NULL,
  address        TEXT,
  bank_name      VARCHAR(50),
  bank_account   VARCHAR(50),
  account_holder VARCHAR(100),
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX properties_owner_idx ON properties (owner_id);

CREATE TRIGGER properties_set_updated_at
  BEFORE UPDATE ON properties
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  