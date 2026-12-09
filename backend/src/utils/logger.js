// =============================================================
// FILE   : src/utils/logger.js
// FUNGSI : Logger sederhana dengan format waktu + level, supaya log
//          di terminal / `docker compose logs` mudah dibaca.
//          (Memenuhi syarat "logging dasar" pada ketentuan project.)
// DIPANGGIL OLEH : server.js, config/db.js, middlewares/errorHandler.js,
//                  dan nanti jobs/ (cron) serta services/
// ARAH   : Menulis ke stdout/stderr, yang ditangkap oleh Docker
// =============================================================

// Fungsi dasar: cetak "waktu [LEVEL] pesan" dan detail opsional
const write = (level, message, meta) => {
  const line = `${new Date().toISOString()} [${level}] ${message}`;
  // error/warn ke stderr, info ke stdout
  const out = level === "INFO" ? console.log : console.error;
  if (meta !== undefined) out(line, meta);
  else out(line);
};

export const logger = {
  info: (message, meta) => write("INFO", message, meta),
  warn: (message, meta) => write("WARN", message, meta),
  error: (message, meta) => write("ERROR", message, meta),
};