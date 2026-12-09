// =============================================================
// FILE   : src/services/tenant.service.js
// FUNGSI : Logika bisnis penghuni. Bagian terpenting: mendaftarkan
//          penghuni (akun + data penghuni + status kamar) dan checkout
//          memakai TRANSAKSI, sehingga data tidak pernah setengah jadi.
//          Semua query dibatasi ke kos milik pemilik yang login.
// DIPANGGIL OLEH : controllers/tenant.controller.js
// ARAH   : services/property.service.js (cari kos pemilik)
//          -> tabel users, tenants, rooms lewat config/db.js
// =============================================================

import bcrypt from "bcryptjs";
import { pool, query } from "../config/db.js";
import { HttpError } from "../utils/httpError.js";
import { getOwnerPropertyId } from "./property.service.js";

// Query dasar yang menggabungkan penghuni + akun + kamar.
// to_char dipakai agar kolom DATE keluar sebagai teks "2026-12-09",
// bukan objek Date JavaScript (yang bisa bergeser sehari karena zona waktu).
const SELECT_TENANT = `
  SELECT t.id, t.user_id, t.room_id, r.room_number,
         u.name, u.email, u.phone,
         to_char(t.check_in_date, 'YYYY-MM-DD')  AS check_in_date,
         t.due_day, t.status,
         to_char(t.check_out_date, 'YYYY-MM-DD') AS check_out_date,
         t.created_at
  FROM tenants t
  JOIN users u ON u.id = t.user_id
  JOIN rooms r ON r.id = t.room_id
`;

// ---------- LIST ----------
export const listTenants = async (ownerId, { status }) => {
  const propertyId = await getOwnerPropertyId(ownerId);

  const params = [propertyId];
  let sql = `${SELECT_TENANT} WHERE r.property_id = $1`;
  if (status) {
    params.push(status);
    sql += ` AND t.status = $2`;
  }
  // 'aktif' tampil sebelum 'keluar', lalu urut nomor kamar
  sql += " ORDER BY t.status, length(r.room_number), r.room_number";

  const { rows } = await query(sql, params);
  return rows;
};

// ---------- DETAIL ----------
// Dipakai juga oleh update untuk memastikan penghuni milik kos pemilik ini.
// Milik pemilik lain -> 404 (bukan 403) agar keberadaannya tidak bocor.
export const getTenant = async (ownerId, tenantId) => {
  const propertyId = await getOwnerPropertyId(ownerId);
  const { rows } = await query(
    `${SELECT_TENANT} WHERE t.id = $1 AND r.property_id = $2`,
    [tenantId, propertyId]
  );
  if (!rows[0]) throw new HttpError(404, "Penghuni tidak ditemukan");
  return rows[0];
};

// ---------- DAFTARKAN PENGHUNI ----------
export const createTenant = async (ownerId, input) => {
  const propertyId = await getOwnerPropertyId(ownerId);

  // Hash dilakukan SEBELUM transaksi dimulai (bcrypt lambat; jangan menahan kunci database)
  const passwordHash = await bcrypt.hash(input.password, 10);

  // Tanggal jatuh tempo bawaan = tanggal masuk, maksimal 28
  const dueDay = input.dueDay ?? Math.min(Number(input.checkInDate.slice(8, 10)), 28);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // 1) Kunci baris kamar (FOR UPDATE): request lain yang menyentuh kamar ini
    //    harus menunggu sampai transaksi ini selesai. Sekaligus cek kepemilikan.
    const roomResult = await client.query(
      "SELECT id, status FROM rooms WHERE id = $1 AND property_id = $2 FOR UPDATE",
      [input.roomId, propertyId]
    );
    const room = roomResult.rows[0];
    if (!room) throw new HttpError(404, "Kamar tidak ditemukan");
    if (room.status !== "kosong") throw new HttpError(409, "Kamar sudah terisi");

    // 2) Buat akun login penghuni (role tenant)
    const userResult = await client.query(
      `INSERT INTO users (name, email, phone, password_hash, role)
       VALUES ($1, $2, $3, $4, 'tenant') RETURNING id`,
      [input.name, input.email, input.phone ?? null, passwordHash]
    );

    // 3) Buat data penghuni yang menghubungkan akun dengan kamar
    const tenantResult = await client.query(
      `INSERT INTO tenants (user_id, room_id, check_in_date, due_day)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [userResult.rows[0].id, input.roomId, input.checkInDate, dueDay]
    );

    // 4) Ubah status kamar menjadi terisi
    await client.query("UPDATE rooms SET status = 'terisi' WHERE id = $1", [input.roomId]);

    await client.query("COMMIT");

    // Ambil data lengkap SETELAH commit untuk dikirim sebagai respons
    return getTenant(ownerId, tenantResult.rows[0].id);
  } catch (err) {
    await client.query("ROLLBACK"); // batalkan semua langkah di atas
    // 23505 = pelanggaran unique; err.constraint menunjukkan index mana
    if (err.code === "23505") {
      if (err.constraint === "users_email_unique") {
        throw new HttpError(409, "Email sudah terdaftar");
      }
      if (err.constraint === "tenants_one_active_per_room") {
        throw new HttpError(409, "Kamar sudah terisi");
      }
    }
    throw err;
  } finally {
    client.release();
  }
};

// ---------- UBAH DATA PENGHUNI ----------
export const updateTenant = async (ownerId, tenantId, data) => {
  const tenant = await getTenant(ownerId, tenantId); // cek kepemilikan + 404

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // COALESCE($1, kolom): jika field tidak dikirim (null), nilai lama dipertahankan
    await client.query(
      `UPDATE users SET name = COALESCE($1, name), phone = COALESCE($2, phone)
       WHERE id = $3`,
      [data.name ?? null, data.phone ?? null, tenant.user_id]
    );
    await client.query(
      "UPDATE tenants SET due_day = COALESCE($1, due_day) WHERE id = $2",
      [data.dueDay ?? null, tenantId]
    );
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }

  return getTenant(ownerId, tenantId);
};

// ---------- CHECKOUT (PENGHUNI KELUAR) ----------
export const checkoutTenant = async (ownerId, tenantId, { checkOutDate }) => {
  const propertyId = await getOwnerPropertyId(ownerId);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Kunci baris penghuni + cek kepemilikan lewat kamar -> kos -> pemilik
    const { rows } = await client.query(
      `SELECT t.id, t.room_id, t.status
       FROM tenants t JOIN rooms r ON r.id = t.room_id
       WHERE t.id = $1 AND r.property_id = $2
       FOR UPDATE OF t`,
      [tenantId, propertyId]
    );
    const tenant = rows[0];
    if (!tenant) throw new HttpError(404, "Penghuni tidak ditemukan");
    if (tenant.status === "keluar") throw new HttpError(409, "Penghuni sudah keluar");

    // Tanggal keluar default hari ini. Aturan "tidak boleh sebelum tanggal masuk"
    // dijaga constraint tenants_dates_valid di database (migrasi 005).
    await client.query(
      `UPDATE tenants
       SET status = 'keluar', check_out_date = COALESCE($1::date, CURRENT_DATE)
       WHERE id = $2`,
      [checkOutDate ?? null, tenantId]
    );

    // Kamar kembali kosong supaya bisa ditempati penghuni baru
    await client.query("UPDATE rooms SET status = 'kosong' WHERE id = $1", [tenant.room_id]);

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    // 23514 = pelanggaran CHECK
    if (err.code === "23514") {
      throw new HttpError(400, "Tanggal keluar tidak boleh sebelum tanggal masuk");
    }
    throw err;
  } finally {
    client.release();
  }

  return getTenant(ownerId, tenantId);
};