// =============================================================
// FILE   : src/validators/payment.validator.js
// FUNGSI : Aturan validasi input modul pembayaran (zod), sisi backend.
//          Catatan: field pada form multipart selalu berupa teks,
//          sehingga angka memakai z.coerce.
// DIPANGGIL OLEH : controllers/payment.controller.js
// ARAH   : Input salah -> ZodError -> errorHandler -> client menerima 400.
//          Input benar -> data bersih diteruskan ke services/payment.service.js
// =============================================================

import { z } from "zod";

const invoiceId = z.coerce
  .number({ error: "invoiceId harus berupa angka" })
  .int("invoiceId tidak valid")
  .positive("invoiceId tidak valid");

const note = z.string().trim().max(500, "Catatan maksimal 500 karakter").optional();

// Form upload bukti transfer oleh penghuni (POST /api/payments)
export const createPaymentSchema = z.object({ invoiceId, note });

// Pencatatan pembayaran tunai oleh pemilik (POST /api/payments/cash)
export const cashPaymentSchema = z.object({ invoiceId, note });

// Penolakan bukti oleh pemilik (POST /api/payments/:id/reject): alasan wajib
export const rejectPaymentSchema = z.object({
  reason: z
    .string({ error: "Alasan penolakan wajib diisi" })
    .trim()
    .min(3, "Alasan penolakan minimal 3 karakter")
    .max(500, "Alasan penolakan maksimal 500 karakter"),
});

// Query string GET /api/payments?status=menunggu&invoiceId=1
export const listQuerySchema = z.object({
  status: z.enum(["menunggu", "dikonfirmasi", "ditolak"]).optional(),
  invoiceId: z.coerce.number().int().positive().optional(),
});