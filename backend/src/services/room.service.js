// =============================================================
// FILE   : src/services/room.service.js
// FUNGSI : Logika bisnis dan query database untuk kamar (CRUD).
//          SEMUA query dibatasi `property_id` milik pemilik yang login,
//          sehingga pemilik A tidak bisa melihat/mengubah kamar pemilik B.
// DIPANGGIL OLEH : controllers/room.controller.js
// ARAH   : services/property.service.js (cari kos pemilik)
//          -> tabel `rooms` lewat config/db.js
// =============================================================

import { query } from "../config/db.js";
import { HttpError } from "../utils/httpError.js";
import { getOwnerPropertyId } from "./property.service.js";

const COLUMNS =
  "id, property_id, room_number, room_type, price, facilities, status, created_at, updated_at";

// PostgreSQL mengirim NUMERIC sebagai teks ("500000.00"); ubah ke angka
const format = (row) => ({ ...row, price: Number(row.price) });

// Pemetaan nama field dari client -> nama kolom di database.
// Dipakai agar query UPDATE dibangun dari daftar tetap (aman dari SQL injection).
const FIELD_TO_COLUMN = {
  roomNumber: "room_number",
  roomType: "room_type",
  price: "price",
  facilities: "facilities",
};

// ---------- LIST ----------
export const listRooms = async (ownerId, { status, q }) => {
  const propertyId = await getOwnerPropertyId(ownerId);

  const params = [propertyId];
  const conditions = ["property_id = $1"];
  if (status) {
    params.push(status);
    conditions.push(`status = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    conditions.push(`(room_number ILIKE $${params.length} OR room_type ILIKE $${params.length})`);
  }

  // Urut agar "2" tampil sebelum "10" (panjang teks dulu, baru abjad)
  const sql = `SELECT ${COLUMNS} FROM rooms WHERE ${conditions.join(" AND ")}
               ORDER BY length(room_number), room_number`;

  const { rows } = await query(sql, params);
  return rows.map(format);
};

// ---------- DETAIL ----------
// Dipakai juga oleh update/delete untuk memastikan kamar milik pemilik ini.
// Jika kamar milik pemilik lain, hasilnya 404 (bukan 403) agar keberadaannya tidak bocor.
export const getRoom = async (ownerId, roomId) => {
  const propertyId = await getOwnerPropertyId(ownerId);
  const { rows } = await query(
    `SELECT ${COLUMNS} FROM rooms WHERE id = $1 AND property_id = $2`,
    [roomId, propertyId]
  );
  if (!rows[0]) throw new HttpError(404, "Kamar tidak ditemukan");
  return format(rows[0]);
};

// ---------- TAMBAH ----------
export const createRoom = async (ownerId, data) => {
  const propertyId = await getOwnerPropertyId(ownerId);
  try {
    const { rows } = await query(
      `INSERT INTO rooms (property_id, room_number, room_type, price, facilities)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING ${COLUMNS}`,
      [propertyId, data.roomNumber, data.roomType ?? null, data.price, data.facilities ?? null]
    );
    return format(rows[0]);
  } catch (err) {
    // 23505 = pelanggaran unique (rooms_number_unique di migrasi 004)
    if (err.code === "23505") throw new HttpError(409, "Nomor kamar sudah dipakai");
    throw err;
  }
};

// ---------- UBAH ----------
export const updateRoom = async (ownerId, roomId, data) => {
  const propertyId = await getOwnerPropertyId(ownerId);

  // Bangun "SET kolom = $n" hanya untuk field yang dikirim client
  const sets = [];
  const params = [];
  for (const [field, column] of Object.entries(FIELD_TO_COLUMN)) {
    if (data[field] !== undefined) {
      params.push(data[field]);
      sets.push(`${column} = $${params.length}`);
    }
  }
  params.push(roomId, propertyId);

  try {
    const { rows } = await query(
      `UPDATE rooms SET ${sets.join(", ")}
       WHERE id = $${params.length - 1} AND property_id = $${params.length}
       RETURNING ${COLUMNS}`,
      params
    );
    if (!rows[0]) throw new HttpError(404, "Kamar tidak ditemukan");
    return format(rows[0]);
  } catch (err) {
    if (err.code === "23505") throw new HttpError(409, "Nomor kamar sudah dipakai");
    throw err;
  }
};

// ---------- HAPUS ----------
export const deleteRoom = async (ownerId, roomId) => {
  const room = await getRoom(ownerId, roomId); // sekaligus cek kepemilikan + 404

  if (room.status === "terisi") {
    throw new HttpError(409, "Kamar masih terisi, tidak bisa dihapus");
  }

  try {
    await query("DELETE FROM rooms WHERE id = $1", [roomId]);
  } catch (err) {
    // 23503 = pelanggaran foreign key: kamar punya riwayat penghuni/tagihan
    if (err.code === "23503") {
      throw new HttpError(409, "Kamar punya riwayat penghuni atau tagihan, tidak bisa dihapus");
    }
    throw err;
  }
};