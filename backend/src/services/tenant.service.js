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
export const listTenants = async (ownerId, { status, q }) => {
  const propertyId = await getOwnerPropertyId(ownerId);

  const params = [propertyId];
  const conditions = ["r.property_id = $1"];
  if (status) {
    params.push(status);
    conditions.push(`t.status = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    conditions.push(
      `(u.name ILIKE $${params.length} OR u.email ILIKE $${params.length})`
    );
  }
  // 'aktif' tampil sebelum 'keluar', lalu urut nomor kamar
  const sql = `${SELECT_TENANT} WHERE ${conditions.join(" AND ")}
               ORDER BY t.status, length(r.room_number), r.room_number`;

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

// ---------- PENGHUNI MANDIRI BELUM DITEMPATKAN ----------
// Akun role tenant yang sudah register sendiri tetapi belum punya baris di
// tabel tenants (belum ada kamar). Muncul di panel pemilik untuk ditempatkan.
export const listUnassignedTenants = async (ownerId, { q } = {}) => {
  const params = [];
  const conditions = [
    "u.role = 'tenant'",
    "NOT EXISTS (SELECT 1 FROM tenants t WHERE t.user_id = u.id)",
  ];
  if (q) {
    params.push(`%${q}%`);
    conditions.push(`(u.name ILIKE $${params.length} OR u.email ILIKE $${params.length})`);
  }
  const { rows } = await query(
    `SELECT u.id AS user_id, u.name, u.email, u.phone,
            to_char(u.created_at, 'YYYY-MM-DD') AS registered_at
     FROM users u
     WHERE ${conditions.join(" AND ")}
     ORDER BY u.created_at DESC`,
    params
  );
  return rows;
};

// ---------- TEMPATKAN AKUN YANG SUDAH ADA ----------
// Dipakai untuk penghuni yang daftar mandiri: akun tidak dibuat ulang dan
// kata sandinya tidak berubah. Hanya membuat relasi ke kamar.
export const placeExistingTenant = async (ownerId, { userId, roomId, checkInDate, dueDay }) => {
  const propertyId = await getOwnerPropertyId(ownerId);
  const due = dueDay ?? Math.min(Number(checkInDate.slice(8, 10)), 28);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const roomResult = await client.query(
      "SELECT id, status FROM rooms WHERE id = $1 AND property_id = $2 FOR UPDATE",
      [roomId, propertyId]
    );
    const room = roomResult.rows[0];
    if (!room) throw new HttpError(404, "Kamar tidak ditemukan");
    if (room.status !== "kosong") throw new HttpError(409, "Kamar sudah terisi");

    const userResult = await client.query(
      "SELECT id, role FROM users WHERE id = $1",
      [userId]
    );
    const acc = userResult.rows[0];
    if (!acc || acc.role !== "tenant") throw new HttpError(404, "Penghuni tidak ditemukan");

    const occupied = await client.query(
      "SELECT 1 FROM tenants WHERE user_id = $1",
      [userId]
    );
    if (occupied.rows[0]) throw new HttpError(409, "Penghuni sudah menempati kamar");

    const tenantResult = await client.query(
      `INSERT INTO tenants (user_id, room_id, check_in_date, due_day)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [userId, roomId, checkInDate, due]
    );
    await client.query("UPDATE rooms SET status = 'terisi' WHERE id = $1", [roomId]);
    await client.query("COMMIT");

    return getTenant(ownerId, tenantResult.rows[0].id);
  } catch (err) {
    await client.query("ROLLBACK");
    if (err.code === "23505") {
      if (err.constraint === "tenants_one_active_per_room") {
        throw new HttpError(409, "Kamar sudah terisi");
      }
      if (err.constraint === "tenants_one_active_per_user") {
        throw new HttpError(409, "Penghuni sudah menempati kamar");
      }
    }
    throw err;
  } finally {
    client.release();
  }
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

    // 2) Akun login penghuni:
    //    - Jika email sudah mendaftar sendiri (role tenant) dan belum punya
    //      kamar aktif, pakai ulang akun itu (jangan buat/ubah password).
    //    - Jika email milik owner atau sudah punya kamar aktif -> tolak.
    //    - Jika email baru -> buat akun baru seperti biasa.
    let userId;
    const existing = await client.query(
      "SELECT id, role FROM users WHERE lower(email) = lower($1)",
      [input.email]
    );
    if (existing.rows[0]) {
      const acc = existing.rows[0];
      if (acc.role !== "tenant") throw new HttpError(409, "Email sudah terdaftar");
      const activeTenancy = await client.query(
        "SELECT 1 FROM tenants WHERE user_id = $1 AND status = 'aktif'",
        [acc.id]
      );
      if (activeTenancy.rows[0]) {
        throw new HttpError(409, "Penghuni ini sudah menempati kamar");
      }
      userId = acc.id;
    } else {
      const userResult = await client.query(
        `INSERT INTO users (name, email, phone, password_hash, role)
         VALUES ($1, $2, $3, $4, 'tenant') RETURNING id`,
        [input.name, input.email, input.phone || null, passwordHash]
      );
      userId = userResult.rows[0].id;
    }

    // 3) Buat data penghuni yang menghubungkan akun dengan kamar
    const tenantResult = await client.query(
      `INSERT INTO tenants (user_id, room_id, check_in_date, due_day)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [userId, input.roomId, input.checkInDate, dueDay]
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

  // Bangun SET hanya untuk field yang dikirim. Dengan begitu string kosong
  // pada phone benar-benar menghapus nomor (bukan diabaikan seperti COALESCE).
  const userSets = [];
  const userParams = [];
  if (data.name !== undefined) {
    userParams.push(data.name);
    userSets.push(`name = $${userParams.length}`);
  }
  if (data.phone !== undefined) {
    userParams.push(data.phone || null);
    userSets.push(`phone = $${userParams.length}`);
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (userSets.length) {
      userParams.push(tenant.user_id);
      await client.query(
        `UPDATE users SET ${userSets.join(", ")} WHERE id = $${userParams.length}`,
        userParams
      );
    }
    if (data.dueDay !== undefined) {
      await client.query("UPDATE tenants SET due_day = $1 WHERE id = $2", [
        data.dueDay,
        tenantId,
      ]);
    }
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

  // Peringatan tunggakan: checkout tetap boleh, tetapi pemilik diberi tahu
  // tagihan yang belum lunas agar tidak terlupakan (keputusan produk).
  const tenant = await getTenant(ownerId, tenantId);
  const { rows: unpaid } = await query(
    `SELECT i.id, i.period_month, i.period_year, i.amount::float8 AS amount, i.status,
            to_char(i.due_date, 'YYYY-MM-DD') AS due_date
     FROM invoices i
     WHERE i.tenant_id = $1 AND i.status IN ('belum_bayar', 'menunggu_konfirmasi', 'terlambat')
     ORDER BY i.period_year, i.period_month`,
    [tenantId]
  );
  return {
    ...tenant,
    unpaidInvoices: unpaid,
    unpaidCount: unpaid.length,
    unpaidTotal: unpaid.reduce((sum, inv) => sum + Number(inv.amount), 0),
  };
};