// =============================================================
// FILE   : src/middlewares/rateLimit.js
// FUNGSI : Pembatas percobaan login/register per IP, untuk mencegah
//          tebak-tebakan password (brute force). Lebih ketat daripada
//          rate limit umum di app.js.
// DIPANGGIL OLEH : routes/auth.routes.js (login dan register)
// ARAH   : Lewat batas -> respons 429 dari sini, controller tidak dijalankan
// =============================================================

import rateLimit from "express-rate-limit";

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // jendela waktu 15 menit
  limit: 10, // maksimal 10 percobaan per IP per jendela
  skipSuccessfulRequests: true, // login yang berhasil tidak dihitung
  message: {
    success: false,
    message: "Terlalu banyak percobaan, coba lagi dalam 15 menit",
  },
});