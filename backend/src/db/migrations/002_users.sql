-- =============================================================
-- FILE   : 002_users.sql
-- FUNGSI : Tabel akun login untuk pemilik (owner) dan penghuni (tenant).
-- DIPAKAI : modul auth (login/register), dan direferensi oleh
--           properties, tenants, payments
-- =============================================================

CREATE TABLE users (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL,
  phone         VARCHAR(20),                 -- nomor WhatsApp (untuk tombol tagih)
  password_hash TEXT         NOT NULL,       -- hasil bcrypt, BUKAN password asli
  role          VARCHAR(10)  NOT NULL
                CHECK (role IN ('owner', 'tenant')),
  is_active     BOOLEAN      NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Email unik tanpa membedakan huruf besar/kecil (Budi@x.com = budi@x.com)
CREATE UNIQUE INDEX users_email_unique ON users (lower(email));

CREATE TRIGGER users_set_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();