// =============================================================
// FILE   : src/server.js
// FUNGSI : TITIK MASUK aplikasi. Menjalankan Express pada port tertentu
//          dan menangani proses berhenti dengan rapi (graceful shutdown).
//          Nanti juga tempat memulai cron job (tagihan & pengingat).
// DIPANGGIL OLEH : `bun run dev`, `bun run start`, dan CMD di Dockerfile
// ARAH   : Memakai app dari app.js, port dari config/env.js, dan menutup
//          koneksi database (config/db.js) saat aplikasi dihentikan
// =============================================================

import app from "./app.js";
import { env } from "./config/env.js";
import { pool } from "./config/db.js";
import { logger } from "./utils/logger.js";

// Mulai mendengarkan request
const server = app.listen(env.PORT, () => {
  logger.info(`API berjalan di port ${env.PORT} (${env.NODE_ENV})`);
  // TODO: panggil startJobs() dari jobs/ di sini setelah file cron dibuat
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