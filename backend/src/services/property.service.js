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

// MVP: satu pemilik = satu kos, jadi ambil kos pertama miliknya
export const getOwnerPropertyId = async (ownerId) => {
  const { rows } = await query(
    "SELECT id FROM properties WHERE owner_id = $1 ORDER BY id LIMIT 1",
    [ownerId]
  );
  if (!rows[0]) throw new HttpError(404, "Data kos belum dibuat");
  return rows[0].id;
};