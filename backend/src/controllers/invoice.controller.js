// =============================================================
// FILE   : src/controllers/invoice.controller.js
// FUNGSI : Penghubung HTTP <-> logika tagihan. Tiap fungsi:
//          validasi input (zod) -> panggil service -> kirim JSON.
//          `req.user` diisi middlewares/auth.js (pemilik atau penghuni yang login).
// DIPANGGIL OLEH : routes/invoices.routes.js
// ARAH   : validators/invoice.validator.js -> services/invoice.service.js
//          -> respons JSON ke frontend
// =============================================================

import * as invoiceService from "../services/invoice.service.js";
import { idParamSchema } from "../validators/room.validator.js"; // aturan :id sama persis
import { createInvoiceSchema, listQuerySchema } from "../validators/invoice.validator.js";

// GET /api/invoices (pemilik)
export const list = async (req, res) => {
  const filters = listQuerySchema.parse(req.query);
  const data = await invoiceService.listInvoices(req.user.id, filters);
  res.json({ success: true, data });
};

// GET /api/invoices/mine (penghuni)
export const listMine = async (req, res) => {
  const data = await invoiceService.listMyInvoices(req.user.id);
  res.json({ success: true, data });
};

// GET /api/invoices/:id (pemilik)
export const detail = async (req, res) => {
  const { id } = idParamSchema.parse(req.params);
  const data = await invoiceService.getInvoice(req.user.id, id);
  res.json({ success: true, data });
};

// POST /api/invoices (pemilik, tagihan manual)
export const create = async (req, res) => {
  const input = createInvoiceSchema.parse(req.body ?? {});
  const data = await invoiceService.createInvoice(req.user.id, input);
  res.status(201).json({ success: true, message: "Tagihan berhasil dibuat", data });
};

// POST /api/invoices/generate (pemilik): jalankan pembuatan tagihan + penandaan terlambat sekarang
export const generate = async (req, res) => {
  const data = await invoiceService.syncOwnerInvoices(req.user.id);
  res.json({ success: true, message: "Sinkronisasi tagihan selesai", data });
};