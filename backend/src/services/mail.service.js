// =============================================================
// FILE   : src/services/mail.service.js
// FUNGSI : Pembungkus nodemailer. Mengirim email jika SMTP dikonfigurasi.
//          Tanpa SMTP: di development email hanya dicatat ke log (tidak
//          terkirim sungguhan); di production ditolak agar tidak diam-diam
//          gagal.
// DIPANGGIL OLEH : services/reminder.service.js
// ARAH   : config/env.js (SMTP_*) -> nodemailer -> server SMTP
// =============================================================

import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

const configured = Boolean(env.SMTP_HOST);
let transporter = null;

const buildTransporter = () => {
  if (configured) {
    return nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
  }
  // Fallback development: tidak mengirim apa pun, hanya menampung pesan.
  return nodemailer.createTransport({ streamTransport: true, buffer: true, newline: "unix" });
};

export const isMailConfigured = () => configured;

export const sendMail = async ({ to, subject, text, html }) => {
  if (env.NODE_ENV === "production" && !configured) {
    throw new Error("SMTP belum dikonfigurasi (SMTP_HOST kosong)");
  }
  if (!transporter) transporter = buildTransporter();

  const info = await transporter.sendMail({
    from: env.MAIL_FROM,
    to,
    subject,
    text,
    html,
  });

  if (!configured) {
    logger.warn(`[mail:dev] email ke ${to} TIDAK benar-benar dikirim (SMTP_HOST kosong)`);
  }
  return info;
};
