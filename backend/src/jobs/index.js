// =============================================================
// FILE   : src/jobs/index.js
// FUNGSI : Penjadwal tugas otomatis (cron). Saat ini satu tugas harian:
//          membuat tagihan baru lalu menandai tagihan yang terlambat.
//          Juga dijalankan sekali saat server start, untuk mengejar
//          jadwal yang terlewat jika server sempat mati. Aman diulang
//          karena pembuatan tagihan tidak pernah membuat duplikat.
// DIPANGGIL OLEH : server.js (startJobs, setelah server mendengarkan port)
// ARAH   : node-cron -> services/invoice.service.js -> database.
//          Hasil dan error dicatat lewat utils/logger.js.
// =============================================================

import cron from "node-cron";
import { generateInvoices, markOverdueInvoices } from "../services/invoice.service.js";
import { runSendReminders } from "./sendReminders.js";
import { logger } from "../utils/logger.js";

// Satu putaran tugas. try/catch wajib: error di job tidak boleh mematikan server.
const runInvoiceJobs = async (source) => {
  try {
    const created = await generateInvoices(); // semua kos
    const overdue = await markOverdueInvoices(); // semua kos
    logger.info(`[job:${source}] tagihan baru: ${created}, ditandai terlambat: ${overdue}`);
  } catch (err) {
    logger.error(`[job:${source}] gagal menjalankan job tagihan`, err.message);
  }
};

export const startJobs = () => {
  // "5 0 * * *" = setiap hari pukul 00:05, memakai zona waktu Indonesia (WIB)
  cron.schedule("5 0 * * *", () => runInvoiceJobs("harian"), { timezone: "Asia/Jakarta" });
  logger.info("Cron job terdaftar: tagihan harian pukul 00:05 WIB");

  // "0 8 * * *" = setiap hari pukul 08:00 WIB, setelah penandaan terlambat.
  cron.schedule("0 8 * * *", () => runSendReminders("harian"), { timezone: "Asia/Jakarta" });
  logger.info("Cron job terdaftar: pengingat email harian pukul 08:00 WIB");

  runInvoiceJobs("startup"); // kejar jadwal yang mungkin terlewat
};