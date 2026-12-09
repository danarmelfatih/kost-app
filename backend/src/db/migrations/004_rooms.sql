-- =============================================================
-- FILE   : 004_rooms.sql
-- FUNGSI : Data kamar kos: nomor, harga sewa, fasilitas, status.
-- DIPAKAI : modul rooms (CRUD), dashboard (kamar terisi/kosong)
-- =============================================================

CREATE TABLE rooms (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  property_id BIGINT        NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  room_number VARCHAR(20)   NOT NULL,
  room_type   VARCHAR(50),
  price       NUMERIC(12,2) NOT NULL CHECK (price >= 0), -- harga sewa per bulan (Rupiah)
  facilities  TEXT,
  status      VARCHAR(10)   NOT NULL DEFAULT 'kosong'
              CHECK (status IN ('kosong', 'terisi')),
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
  -- Nomor kamar tidak boleh kembar di kos yang sama
  CONSTRAINT rooms_number_unique UNIQUE (property_id, room_number)
);

CREATE TRIGGER rooms_set_updated_at
  BEFORE UPDATE ON rooms
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();