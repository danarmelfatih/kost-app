// =============================================================
// FILE   : src/middlewares/errorHandler.js
// FUNGSI : Penanganan error terpusat. Berisi dua middleware:
//          1) notFound     : menjawab URL yang tidak ada (404)
//          2) errorHandler : menangkap SEMUA error dari route/controller
//                            dan mengubahnya jadi respons JSON yang rapi
// DIPANGGIL OLEH : app.js, dipasang PALING AKHIR setelah semua route
// ARAH   : Mengirim respons JSON ke client (frontend).
//          Detail error server hanya dicatat di log, tidak dibocorkan ke client.
// CATATAN: Express 5 otomatis meneruskan error dari fungsi async ke sini,
//          jadi controller tidak perlu try/catch di setiap fungsi.
// =============================================================

import { z, ZodError } from "zod";
import { logger } from "../utils/logger.js";

// Dipanggil jika tidak ada route yang cocok dengan URL yang diminta
export const notFound = (req, res) => {
  res.status(404).json({ success: false, message: "Endpoint tidak ditemukan" });
};

// Express mengenali error handler dari 4 parameter (err, req, res, next)
export const errorHandler = (err, req, res, next) => {
  // 1) Error validasi input dari zod -> 400 + detail per field
  if (err instanceof ZodError) {
    const { formErrors, fieldErrors } = z.flattenErrors(err);
    return res.status(400).json({
      success: false,
      message: formErrors[0] ?? "Data tidak valid",
      errors: fieldErrors,
    });
  }

  // 2) Error lain: pakai status bawaan error (mis. 400 untuk JSON rusak,
  //    401/403/404 yang kita lempar sendiri), default 500
  const status = err.status || err.statusCode || 500;

  // Error server (5xx) dicatat lengkap di log untuk debugging
  if (status >= 500) logger.error(err.message, err.stack);

  res.status(status).json({
    success: false,
    // Untuk 5xx, sembunyikan pesan asli agar tidak membocorkan detail internal
    message: status >= 500 ? "Terjadi kesalahan pada server" : err.message,
  });
};