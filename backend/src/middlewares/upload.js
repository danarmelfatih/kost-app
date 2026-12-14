// =============================================================
// FILE   : src/middlewares/upload.js
// FUNGSI : Menerima unggahan bukti pembayaran (field "proof") dengan multer,
//          lengkap dengan perlindungan:
//          - hanya JPG, PNG, PDF dan maksimal 2 MB
//          - nama file diganti UUID acak (nama asli pengguna tidak dipakai)
//          - isi file diperiksa lewat magic bytes, bukan hanya ekstensi/tipe
//            yang diklaim client (keduanya mudah dipalsukan)
// DIPANGGIL OLEH : routes/payments.routes.js (pada POST /api/payments)
// ARAH   : File tersimpan di config/uploads.js (UPLOAD_DIR) -> req.file terisi
//          -> controller. Gagal -> HttpError 400 -> errorHandler.
// =============================================================

import crypto from "node:crypto";
import path from "node:path";
import { open, unlink } from "node:fs/promises";
import multer from "multer";
import { UPLOAD_DIR } from "../config/uploads.js";
import { HttpError } from "../utils/httpError.js";

const MAX_SIZE = 2 * 1024 * 1024; // 2 MB

// Tipe yang diizinkan -> ekstensi yang kita tentukan sendiri
const ALLOWED = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "application/pdf": ".pdf",
};

// Tanda pengenal di awal isi file (magic bytes)
const SIGNATURES = {
  ".jpg": [0xff, 0xd8, 0xff],
  ".png": [0x89, 0x50, 0x4e, 0x47],
  ".pdf": [0x25, 0x50, 0x44, 0x46], // "%PDF"
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOAD_DIR),
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + ALLOWED[file.mimetype]),
  }),
  limits: { fileSize: MAX_SIZE, files: 1 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED[file.mimetype]) return cb(null, true);
    cb(new HttpError(400, "Format file harus JPG, PNG, atau PDF"));
  },
}).single("proof"); // nama field pada form: "proof"

// Cocokkan beberapa byte pertama file dengan tanda pengenal formatnya
const hasValidSignature = async (filePath, ext) => {
  const handle = await open(filePath, "r");
  try {
    const buffer = Buffer.alloc(4);
    await handle.read(buffer, 0, 4, 0);
    return SIGNATURES[ext].every((byte, i) => buffer[i] === byte);
  } finally {
    await handle.close();
  }
};

export const uploadProof = (req, res, next) => {
  upload(req, res, async (err) => {
    // Error dari multer diterjemahkan ke pesan yang ramah
    if (err instanceof multer.MulterError) {
      const message =
        err.code === "LIMIT_FILE_SIZE"
          ? "Ukuran file maksimal 2 MB"
          : "Unggahan tidak valid (gunakan satu file pada field 'proof')";
      return next(new HttpError(400, message));
    }
    if (err) return next(err);

    try {
      if (!req.file) {
        throw new HttpError(400, "File bukti pembayaran wajib diunggah (field: proof)");
      }
      const ext = path.extname(req.file.filename);
      if (!(await hasValidSignature(req.file.path, ext))) {
        await unlink(req.file.path).catch(() => {}); // hapus file mencurigakan
        throw new HttpError(400, "Isi file tidak sesuai dengan formatnya");
      }
      next();
    } catch (error) {
      next(error);
    }
  });
};