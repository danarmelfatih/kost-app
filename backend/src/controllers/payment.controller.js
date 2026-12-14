// =============================================================
// FILE   : src/controllers/payment.controller.js
// FUNGSI : Penghubung HTTP <-> logika pembayaran. Tiap fungsi:
//          validasi input (zod) -> panggil service -> kirim JSON.
//          Khusus upload: jika proses gagal setelah file tersimpan,
//          file dihapus agar tidak menumpuk file yatim di server.
//          `req.user` diisi middlewares/auth.js.
// DIPANGGIL OLEH : routes/payments.routes.js
// ARAH   : validators/payment.validator.js -> services/payment.service.js
//          -> respons JSON ke frontend (khusus proof: mengirim berkas)
// =============================================================

import path from "node:path";
import { unlink } from "node:fs/promises";
import * as paymentService from "../services/payment.service.js";
import { UPLOAD_DIR } from "../config/uploads.js";
import { HttpError } from "../utils/httpError.js";
import { idParamSchema } from "../validators/room.validator.js"; // aturan :id sama persis
import {
  createPaymentSchema,
  cashPaymentSchema,
  rejectPaymentSchema,
  listQuerySchema,
} from "../validators/payment.validator.js";

// POST /api/payments (penghuni, multipart/form-data)
export const create = async (req, res) => {
  try {
    // {...req.body}: multer membuat objek tanpa prototype; disalin agar aman untuk zod
    const input = createPaymentSchema.parse({ ...req.body });
    const data = await paymentService.createTransferPayment(req.user.id, input, req.file);
    res.status(201).json({
      success: true,
      message: "Bukti pembayaran terkirim, menunggu konfirmasi pemilik",
      data,
    });
  } catch (err) {
    // Buang file yang tidak jadi dipakai. Guard req.file: error bisa terjadi
    // sebelum multer menyimpan file (mis. validasi invoiceId gagal).
    if (req.file?.path) await unlink(req.file.path).catch(() => {});
    throw err;
  }
};

// GET /api/payments/mine (penghuni)
export const listMine = async (req, res) => {
  const data = await paymentService.listMyPayments(req.user.id);
  res.json({ success: true, data });
};

// GET /api/payments (pemilik)
export const list = async (req, res) => {
  const filters = listQuerySchema.parse(req.query);
  const data = await paymentService.listPayments(req.user.id, filters);
  res.json({ success: true, data });
};

// GET /api/payments/:id (pemilik)
export const detail = async (req, res) => {
  const { id } = idParamSchema.parse(req.params);
  const data = await paymentService.getPayment(req.user.id, id);
  res.json({ success: true, data });
};

// GET /api/payments/:id/proof (pemilik atau penghuni pemilik bukti)
// Mengirim berkas bukti. Frontend memanggilnya dengan fetch + header Authorization,
// lalu menampilkan hasilnya (blob), karena tag <img> biasa tidak bisa membawa token.
export const proof = async (req, res, next) => {
  const { id } = idParamSchema.parse(req.params);
  const filename = await paymentService.getProofFilename(req.user, id);

  // path.basename: pengaman agar nama file dari database tidak bisa keluar dari folder uploads
  const filePath = path.join(UPLOAD_DIR, path.basename(filename));
  res.set("Cache-Control", "private, no-store"); // bukti pembayaran tidak boleh disimpan cache bersama
  res.sendFile(filePath, (err) => {
    if (!err || res.headersSent) return;
    next(err.code === "ENOENT" ? new HttpError(404, "File bukti tidak ditemukan") : err);
  });
};

// POST /api/payments/:id/confirm (pemilik)
export const confirm = async (req, res) => {
  const { id } = idParamSchema.parse(req.params);
  const data = await paymentService.confirmPayment(req.user.id, id);
  res.json({ success: true, message: "Pembayaran dikonfirmasi, tagihan lunas", data });
};

// POST /api/payments/:id/reject (pemilik)
export const reject = async (req, res) => {
  const { id } = idParamSchema.parse(req.params);
  const input = rejectPaymentSchema.parse(req.body ?? {});
  const data = await paymentService.rejectPayment(req.user.id, id, input);
  res.json({ success: true, message: "Pembayaran ditolak", data });
};

// POST /api/payments/cash (pemilik)
export const cash = async (req, res) => {
  const input = cashPaymentSchema.parse(req.body ?? {});
  const data = await paymentService.recordCashPayment(req.user.id, input);
  res.status(201).json({ success: true, message: "Pembayaran tunai dicatat, tagihan lunas", data });
};