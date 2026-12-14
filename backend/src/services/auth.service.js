// =============================================================
// FILE   : src/services/auth.service.js
// FUNGSI : Logika bisnis auth: mendaftarkan pemilik, memeriksa login,
//          membuat token JWT, dan mengganti password. Di sinilah
//          hashing password (bcryptjs) dan query ke database terjadi.
// DIPANGGIL OLEH : controllers/auth.controller.js
// ARAH   : Membaca/menulis tabel `users` dan `properties` lewat
//          config/db.js; membuat token memakai env.JWT_SECRET.
// =============================================================

import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { pool, query } from "../config/db.js";
import { HttpError } from "../utils/httpError.js";
import { logger } from "../utils/logger.js";

// Kolom yang BOLEH dikirim ke client. password_hash tidak pernah ikut.
const PUBLIC_COLUMNS = "id, name, email, phone, role";

// Hash palsu untuk dibandingkan saat email tidak ditemukan, supaya waktu
// respons login sama (menyulitkan orang menebak email mana yang terdaftar)
const DUMMY_HASH = bcrypt.hashSync("password-palsu-untuk-timing", 10);

// Membuat token JWT berisi id (sub) dan role, kedaluwarsa sesuai env
const signToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });

// ---------- REGISTER PEMILIK ----------
// Membuat akun owner + data kos (properties) dalam SATU transaksi:
// kalau salah satunya gagal, keduanya dibatalkan (tidak ada data setengah jadi).
export const registerOwner = async ({ name, email, phone, password, propertyName }) => {
  const passwordHash = await bcrypt.hash(password, 10); // password asli tidak pernah disimpan

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `INSERT INTO users (name, email, phone, password_hash, role)
       VALUES ($1, $2, $3, $4, 'owner')
       RETURNING ${PUBLIC_COLUMNS}`,
      [name, email, phone ?? null, passwordHash]
    );
    const user = rows[0];

    await client.query(
      `INSERT INTO properties (owner_id, name) VALUES ($1, $2)`,
      [user.id, propertyName]
    );

    await client.query("COMMIT");
    logger.info(`[auth] pemilik baru terdaftar: ${user.email}`);
    return { user, token: signToken(user) };
  } catch (err) {
    await client.query("ROLLBACK");
    // 23505 = kode PostgreSQL untuk pelanggaran unique (index email di migrasi 002)
    if (err.code === "23505") throw new HttpError(409, "Email sudah terdaftar");
    throw err;
  } finally {
    client.release();
  }
};

// ---------- REGISTER PENGHUNI (MANDIRI) ----------
// Membuat akun login role 'tenant' saja (tanpa kamar). Pemilik yang nanti
// menempatkan penghuni ke kamar lewat menu Penghuni; akun ini akan dipakai ulang.
export const registerTenant = async ({ name, email, phone, password }) => {
  const passwordHash = await bcrypt.hash(password, 10);

  try {
    const { rows } = await query(
      `INSERT INTO users (name, email, phone, password_hash, role)
       VALUES ($1, $2, $3, $4, 'tenant')
       RETURNING ${PUBLIC_COLUMNS}`,
      [name, email, phone ?? null, passwordHash]
    );
    const user = rows[0];
    logger.info(`[auth] penghuni baru terdaftar: ${user.email}`);
    return { user, token: signToken(user) };
  } catch (err) {
    // 23505 = pelanggaran unique (index email di migrasi 002)
    if (err.code === "23505") throw new HttpError(409, "Email sudah terdaftar");
    throw err;
  }
};

// ---------- LOGIN ----------
export const login = async ({ email, password }) => {
  const { rows } = await query(
    `SELECT ${PUBLIC_COLUMNS}, password_hash, is_active
     FROM users WHERE lower(email) = lower($1)`,
    [email]
  );
  const user = rows[0];

  // Selalu jalankan bcrypt.compare walau user tidak ada (lihat DUMMY_HASH)
  const match = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);

  // Pesan sengaja sama untuk "email salah" dan "password salah"
  if (!user || !match) {
    logger.warn(`[auth] login gagal: ${email}`);
    throw new HttpError(401, "Email atau password salah");
  }
  if (!user.is_active) {
    logger.warn(`[auth] login ditolak (akun nonaktif): ${email}`);
    throw new HttpError(403, "Akun dinonaktifkan");
  }

  delete user.password_hash; // jangan bocor ke respons
  delete user.is_active;
  logger.info(`[auth] login ${user.role}: ${user.email}`);
  return { user, token: signToken(user) };
};

// ---------- GANTI PASSWORD ----------
export const changePassword = async (userId, { currentPassword, newPassword }) => {
  const { rows } = await query("SELECT password_hash FROM users WHERE id = $1", [userId]);
  if (!rows[0]) throw new HttpError(404, "Akun tidak ditemukan");

  const match = await bcrypt.compare(currentPassword, rows[0].password_hash);
  if (!match) throw new HttpError(400, "Password lama salah");

  const newHash = await bcrypt.hash(newPassword, 10);
  await query("UPDATE users SET password_hash = $1 WHERE id = $2", [newHash, userId]);
};