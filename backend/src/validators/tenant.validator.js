// =============================================================
// FILE   : src/validators/tenant.validator.js
// FUNGSI : Aturan validasi input modul penghuni (zod), sisi backend.
// DIPANGGIL OLEH : controllers/tenant.controller.js
// ARAH   : Input salah -> ZodError -> errorHandler -> client menerima 400.
//          Input benar -> data bersih diteruskan ke services/tenant.service.js
// =============================================================

import { z } from "zod";

// Tanggal harus berformat YYYY-MM-DD dan benar-benar ada di kalender
// (2026-02-31 ditolak). Disimpan sebagai teks agar tidak kena pergeseran zona waktu.
const dateString = z.iso.date("Tanggal harus berformat YYYY-MM-DD");

// Email dirapikan (trim + huruf kecil) lalu dicek formatnya
const email = z.string().trim().toLowerCase().pipe(z.email("Format email tidak valid"));

// Nomor HP opsional, contoh: 08123456789 atau +628123456789
const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9]{8,15}$/, "Nomor HP tidak valid")
  .optional();

// Tanggal jatuh tempo tiap bulan: 1-28 agar valid di semua bulan (termasuk Februari)
const dueDay = z.coerce
  .number({ error: "Tanggal jatuh tempo harus berupa angka" })
  .int("Tanggal jatuh tempo harus bilangan bulat")
  .min(1, "Tanggal jatuh tempo minimal 1")
  .max(28, "Tanggal jatuh tempo maksimal 28");

// Body POST /api/tenants (mendaftarkan penghuni + membuat akun loginnya)
export const createTenantSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  email,
  phone,
  // Password awal yang ditentukan pemilik (maks 72 karena batas bcrypt)
  password: z.string().min(8, "Password minimal 8 karakter").max(72),
  roomId: z.coerce.number({ error: "roomId harus berupa angka" }).int().positive(),
  checkInDate: dateString,
  dueDay: dueDay.optional(), // kosong -> pakai tanggal masuk (maks 28)
});

// Body PUT /api/tenants/:id (semua opsional, minimal satu harus ada)
export const updateTenantSchema = z
  .object({
    name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
    phone: phone.unwrap(), // tanpa .optional() ganda; partial() di bawah yang membuatnya opsional
    dueDay,
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, "Tidak ada data yang diubah");

// Body POST /api/tenants/:id/checkout (tanggal keluar opsional, default hari ini)
export const checkoutSchema = z.object({
  checkOutDate: dateString.optional(),
});

// Query string GET /api/tenants?status=aktif
export const listQuerySchema = z.object({
  status: z.enum(["aktif", "keluar"]).optional(),
});