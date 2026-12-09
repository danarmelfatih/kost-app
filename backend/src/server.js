// =============================================================
// FILE   : src/server.js
// FUNGSI : TITIK MASUK aplikasi. Menjalankan Express pada port tertentu,
//          memulai cron job (tagihan harian), dan menangani proses
//          berhenti dengan rapi (graceful shutdown).
// DIPANGGIL OLEH : `bun run dev`, `bun run start`, dan CMD di Dockerfile
// ARAH   : Memakai app dari app.js, port dari config/env.js, jadwal dari
//          jobs/index.js, dan menutup koneksi database (config/db.js)
//          saat aplikasi dihentikan
// =============================================================

import app from "./app.js";
import { env } from "./config/env.js";
import { pool } from "./config/db.js";
import { startJobs } from "./jobs/index.js";
import { logger } from "./utils/logger.js";

// Mulai mendengarkan request
const server = app.listen(env.PORT, () => {
  logger.info(`API berjalan di port ${env.PORT} (${env.NODE_ENV})`);
  startJobs(); // daftarkan cron job setelah server siap
});

// Graceful shutdown: dipanggil saat container di-stop (SIGTERM) atau
// saat menekan Ctrl+C (SIGINT). Berhenti menerima request baru,
// menyelesaikan yang berjalan, lalu menutup koneksi database.
const shutdown = (signal) => {
  logger.info(`Menerima ${signal}, menghentikan server...`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));