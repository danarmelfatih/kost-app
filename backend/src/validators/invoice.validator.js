// =============================================================
// FILE   : src/validators/invoice.validator.js
// FUNGSI : Aturan validasi input modul tagihan (zod), sisi backend.
// DIPANGGIL OLEH : controllers/invoice.controller.js
// ARAH   : Input salah -> ZodError -> errorHandler -> client menerima 400.
//          Input benar -> data bersih diteruskan ke services/invoice.service.js
// =============================================================

import { z } from "zod";

// Tanggal berformat YYYY-MM-DD dan benar-benar ada di kalender
const dateString = z.iso.date("Tanggal harus berformat YYYY-MM-DD");

// Body POST /api/invoices (tagihan manual).
// amount dan dueDate opsional: kosong -> otomatis (harga kamar / tanggal jatuh tempo penghuni)
export const createInvoiceSchema = z.object({
  tenantId: z.coerce.number({ error: "tenantId harus berupa angka" }).int().positive(),
  periodMonth: z.coerce
    .number({ error: "periodMonth harus berupa angka" })
    .int()
    .min(1, "Bulan harus 1-12")
    .max(12, "Bulan harus 1-12"),
  periodYear: z.coerce
    .number({ error: "periodYear harus berupa angka" })
    .int()
    .min(2024, "Tahun minimal 2024")
    .max(2100, "Tahun tidak valid"),
  amount: z.coerce
    .number({ error: "amount harus berupa angka" })
    .positive("Nominal harus lebih dari 0")
    .max(100_000_000)
    .optional(),
  dueDate: dateString.optional(),
});

// Query string GET /api/invoices?status=terlambat&month=12&year=2026&tenantId=1
export const listQuerySchema = z.object({
  status: z.enum(["belum_bayar", "menunggu_konfirmasi", "lunas", "terlambat"]).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  year: z.coerce.number().int().min(2024).max(2100).optional(),
  tenantId: z.coerce.number().int().positive().optional(),
});