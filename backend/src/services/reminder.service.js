// =============================================================
// FILE   : src/services/reminder.service.js
// FUNGSI : Mengirim pengingat tagihan lewat email pada H-3, hari-H, dan setiap
//          hari selama menunggak (H+1 dan seterusnya), lalu mencatat setiap
//          percobaan ke tabel reminder_logs.
//          Anti-duplikat: satu tagihan tidak dikirimi email lagi pada hari
//          yang sama (WIB), meskipun job dijalankan berulang.
// DIPANGGIL OLEH : jobs/sendReminders.js (cron harian 08:00 WIB)
// ARAH   : tabel invoices/tenants/users/rooms -> mail.service.js
//          -> reminder_logs
// =============================================================

import { query } from "../config/db.js";
import { sendMail } from "./mail.service.js";
import { logger } from "../utils/logger.js";

// "Sekarang" menurut WIB (database memakai UTC)
const NOW = "(now() AT TIME ZONE 'Asia/Jakarta')";

const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const monthName = (m) => MONTHS[Number(m) - 1] || "-";

// Selisih hari (due_date - hari ini WIB) yang memicu pengingat.
// 3 = H-3, 0 = hari-H, <= -1 = H+1 dan seterusnya selama menunggak.
const SELECT_DUE = `
  SELECT i.id, i.period_month, i.period_year, i.amount::float8 AS amount,
         to_char(i.due_date, 'YYYY-MM-DD') AS due_date,
         (i.due_date - (${NOW})::date) AS days_to_due,
         u.name AS tenant_name, u.email AS tenant_email, r.room_number
  FROM invoices i
  JOIN tenants t ON t.id = i.tenant_id
  JOIN users   u ON u.id = t.user_id
  JOIN rooms   r ON r.id = i.room_id
  WHERE i.status IN ('belum_bayar', 'terlambat')
    AND (
      (i.due_date - (${NOW})::date) = 3
      OR (i.due_date - (${NOW})::date) <= 0
    )
    AND NOT EXISTS (
      SELECT 1 FROM reminder_logs rl
      WHERE rl.invoice_id = i.id
        AND rl.channel = 'email'
        AND (rl.sent_at AT TIME ZONE 'Asia/Jakarta')::date = (${NOW})::date
    )
  ORDER BY i.due_date, i.id
`;

const formatDate = (iso) => {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });
};

const compose = (inv) => {
  const period = `${monthName(inv.period_month)} ${inv.period_year}`;
  const amount = `Rp ${Number(inv.amount).toLocaleString("id-ID")}`;
  const days = Number(inv.days_to_due);

  let subject;
  let intro;
  if (days === 3) {
    subject = `Pengingat: tagihan ${period} jatuh tempo 3 hari lagi`;
    intro = `Tagihan ${period} sebesar ${amount} akan jatuh tempo pada ${formatDate(inv.due_date)} (3 hari lagi).`;
  } else if (days === 0) {
    subject = `Tagihan ${period} jatuh tempo hari ini`;
    intro = `Tagihan ${period} sebesar ${amount} jatuh tempo hari ini (${formatDate(inv.due_date)}).`;
  } else {
    const overdueDays = Math.abs(days);
    subject = `Tagihan ${period} sudah lewat jatuh tempo`;
    intro = `Tagihan ${period} sebesar ${amount} telah lewat jatuh tempo ${overdueDays} hari (sejak ${formatDate(inv.due_date)}).`;
  }

  const text = [
    `Halo ${inv.tenant_name},`,
    "",
    intro,
    `Kamar: ${inv.room_number}`,
    "",
    "Silakan lakukan pembayaran dan unggah bukti melalui portal penghuni.",
    "",
    "Terima kasih.",
  ].join("\n");

  return { subject, text };
};

// Kirim semua pengingat yang jatuh tempo hari ini. Mengembalikan rekap.
export const sendDueReminders = async () => {
  const { rows } = await query(SELECT_DUE);
  let sent = 0;
  let failed = 0;

  for (const inv of rows) {
    if (!inv.tenant_email) {
      // Tanpa email, tidak ada yang bisa dikirimi; catat sebagai gagal.
      await query(
        `INSERT INTO reminder_logs (invoice_id, channel, status, error_message)
         VALUES ($1, 'email', 'gagal', $2)`,
        [inv.id, "Penghuni tidak memiliki email"]
      );
      failed++;
      continue;
    }

    const { subject, text } = compose(inv);
    try {
      await sendMail({ to: inv.tenant_email, subject, text });
      await query(
        `INSERT INTO reminder_logs (invoice_id, channel, status) VALUES ($1, 'email', 'terkirim')`,
        [inv.id]
      );
      sent++;
    } catch (err) {
      await query(
        `INSERT INTO reminder_logs (invoice_id, channel, status, error_message)
         VALUES ($1, 'email', 'gagal', $2)`,
        [inv.id, String(err.message).slice(0, 500)]
      );
      failed++;
      logger.warn(`[reminder] gagal mengirim email tagihan ${inv.id}: ${err.message}`);
    }
  }

  return { total: rows.length, sent, failed };
};
