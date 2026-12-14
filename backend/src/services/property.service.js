// =============================================================
// FILE   : src/services/property.service.js
// FUNGSI : Mencari id kos (properties) milik seorang pemilik.
//          Dipisah ke file sendiri karena modul rooms, tenants,
//          invoices, dan dashboard semuanya butuh tahu "kos milik siapa".
//          Inilah yang menjaga data antar pemilik tidak bercampur.
// DIPANGGIL OLEH : services/room.service.js (dan modul lain nanti)
// ARAH   : Membaca tabel `properties` lewat config/db.js
// =============================================================

import { query } from "../config/db.js";
import { HttpError } from "../utils/httpError.js";

const OWNER_COLUMNS =
  "id, name, address, bank_name, bank_account, account_holder, created_at, updated_at";

// MVP: satu pemilik = satu kos, jadi ambil kos pertama miliknya
export const getOwnerPropertyId = async (ownerId) => {
  const { rows } = await query(
    "SELECT id FROM properties WHERE owner_id = $1 ORDER BY id LIMIT 1",
    [ownerId]
  );
  if (!rows[0]) throw new HttpError(404, "Data kos belum dibuat");
  return rows[0].id;
};

// ---------- INFO KOS (PEMILIK) ----------
export const getOwnerProperty = async (ownerId) => {
  const { rows } = await query(
    `SELECT ${OWNER_COLUMNS} FROM properties WHERE owner_id = $1 ORDER BY id LIMIT 1`,
    [ownerId]
  );
  if (!rows[0]) throw new HttpError(404, "Data kos belum dibuat");
  return rows[0];
};

// ---------- UBAH INFO KOS + REKENING (PEMILIK) ----------
// COALESCE: field yang tidak dikirim (undefined) mempertahankan nilai lama;
// string kosong tetap disimpan agar pemilik bisa mengosongkan kolom opsional.
export const updateOwnerProperty = async (ownerId, data) => {
  const { rows } = await query(
    `UPDATE properties
     SET name = COALESCE($1, name),
         address = COALESCE($2, address),
         bank_name = COALESCE($3, bank_name),
         bank_account = COALESCE($4, bank_account),
         account_holder = COALESCE($5, account_holder)
     WHERE owner_id = $6
     RETURNING ${OWNER_COLUMNS}`,
    [
      data.name ?? null,
      data.address ?? null,
      data.bankName ?? null,
      data.bankAccount ?? null,
      data.accountHolder ?? null,
      ownerId,
    ]
  );
  if (!rows[0]) throw new HttpError(404, "Data kos belum dibuat");
  return rows[0];
};

// ---------- INFO KOS UNTUK PENGHUNI ----------
// Penghuni perlu tahu ke rekening mana harus transfer. Ambil kos dari kamar
// yang pernah/ sedang ditempatinya (utamakan yang masih aktif).
export const getTenantProperty = async (userId) => {
  const { rows } = await query(
    `SELECT p.name AS property_name, p.address,
            p.bank_name, p.bank_account, p.account_holder,
            r.room_number, t.status AS tenant_status
     FROM tenants t
     JOIN rooms r ON r.id = t.room_id
     JOIN properties p ON p.id = r.property_id
     WHERE t.user_id = $1
     ORDER BY (t.status = 'aktif') DESC, t.id DESC
     LIMIT 1`,
    [userId]
  );
  if (!rows[0]) throw new HttpError(404, "Data kos belum tersedia");
  return rows[0];
};