// =============================================================
// FILE   : src/validators/property.validator.js
// FUNGSI : Aturan validasi input informasi kos dan rekening tujuan transfer.
// DIPANGGIL OLEH : controllers/property.controller.js
// ARAH   : Input salah -> ZodError -> errorHandler -> client menerima 400.
//          Input benar -> data bersih diteruskan ke services/property.service.js
// =============================================================

import { z } from "zod";

// Body PUT /api/properties (semua opsional, minimal satu harus ada).
// String kosong diizinkan agar pemilik bisa mengosongkan kolom opsional.
export const updatePropertySchema = z
  .object({
    name: z.string().trim().min(2, "Nama kos minimal 2 karakter").max(120),
    address: z.string().trim().max(300),
    bankName: z.string().trim().max(100),
    bankAccount: z.string().trim().max(50),
    accountHolder: z.string().trim().max(100),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, "Tidak ada data yang diubah");
