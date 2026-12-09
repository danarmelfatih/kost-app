-- =============================================================
-- FILE   : 001_extensions_and_helpers.sql
-- FUNGSI : Fungsi bantu yang dipakai tabel-tabel setelahnya.
-- DIJALANKAN OLEH : db/migrate.js (urutan pertama)
-- =============================================================

-- Fungsi trigger: otomatis mengisi kolom updated_at dengan waktu sekarang
-- setiap kali sebuah baris di-UPDATE. Dipasang di tabel yang punya updated_at.
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;