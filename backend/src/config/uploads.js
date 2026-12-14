// =============================================================
// FILE   : src/config/uploads.js
// FUNGSI : Menentukan lokasi folder penyimpanan bukti pembayaran
//          (backend/uploads) dan membuatnya jika belum ada.
//          Lokasi dihitung dari posisi file ini, bukan dari folder tempat
//          perintah dijalankan, jadi hasilnya sama di laptop maupun Docker
//          (di Docker: /app/uploads, yang dipasang sebagai volume).
// DIPANGGIL OLEH : middlewares/upload.js (menyimpan file),
//                  controllers/payment.controller.js (membaca/menghapus file)
// ARAH   : Mengekspor UPLOAD_DIR (path absolut)
// =============================================================

import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// src/config -> naik dua tingkat -> backend/ -> uploads/
export const UPLOAD_DIR = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "uploads"
);

mkdirSync(UPLOAD_DIR, { recursive: true }); // tidak error jika sudah ada