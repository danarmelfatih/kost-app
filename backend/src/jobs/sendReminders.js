// =============================================================
// FILE   : src/jobs/sendReminders.js
// FUNGSI : Pembungkus job pengingat email. try/catch wajib agar error
//          (mis. SMTP mati) tidak mematikan server/cron lain.
// DIPANGGIL OLEH : jobs/index.js (cron harian 08:00 WIB)
// ARAH   : services/reminder.service.js -> reminder_logs
// =============================================================

import { sendDueReminders } from "../services/reminder.service.js";
import { logger } from "../utils/logger.js";

export const runSendReminders = async (source = "manual") => {
  try {
    const result = await sendDueReminders();
    logger.info(
      `[job:${source}] pengingat email — total ${result.total}, terkirim ${result.sent}, gagal ${result.failed}`
    );
    return result;
  } catch (err) {
    logger.error(`[job:${source}] gagal menjalankan pengingat email`, err.message);
    return null;
  }
};
