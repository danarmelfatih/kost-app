// =============================================================
// FILE   : src/config/db.js
// FUNGSI : Membuat "pool" koneksi ke PostgreSQL. Pool menyimpan beberapa
//          koneksi yang dipakai ulang, jadi lebih efisien daripada
//          membuka koneksi baru di setiap request.
// DIPANGGIL OLEH : routes/index.js (health check), db/migrate.js,
//                  server.js (menutup pool saat shutdown), dan nanti
//                  semua file di services/ untuk menjalankan query
// ARAH   : Terhubung ke PostgreSQL sesuai env.DATABASE_URL
// =============================================================

import pg from "pg";
import { env } from "./env.js";
import { logger } from "../utils/logger.js";

// Pool koneksi; max = jumlah koneksi bersamaan paling banyak
export const pool = new pg.Pool({
  connectionString: env.DATABASE_URL,
  max: 10,
});

// Jika ada koneksi idle yang putus, catat ke log (tanpa mematikan aplikasi)
pool.on("error", (err) => {
  logger.error("Error pada koneksi database", err.message);
});

// Helper singkat untuk query biasa.
// Selalu pakai parameter ($1, $2, ...) agar aman dari SQL injection:
//   query("SELECT * FROM rooms WHERE id = $1", [id])
export const query = (text, params) => pool.query(text, params);