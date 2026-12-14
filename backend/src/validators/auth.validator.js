// =============================================================
// FILE   : src/validators/auth.validator.js
// FUNGSI : Aturan validasi input untuk endpoint auth memakai zod.
//          Ini validasi SISI BACKEND (syarat ketentuan project):
//          data dari client tidak pernah dipercaya begitu saja.
// DIPANGGIL OLEH : controllers/auth.controller.js
// ARAH   : Jika input salah, zod melempar ZodError -> ditangkap
//          errorHandler -> client menerima 400 + detail per field.
//          Jika benar, mengembalikan data yang sudah bersih (trim, dll).
// =============================================================

import { z } from "zod";

// Email: dirapikan (trim + huruf kecil) lalu dicek formatnya
const email = z.string().trim().toLowerCase().pipe(z.email("Format email tidak valid"));

// Password: minimal 8 karakter. Maksimal 72 karena bcrypt hanya membaca 72 byte pertama.
const password = z
  .string()
  .min(8, "Password minimal 8 karakter")
  .max(72, "Password maksimal 72 karakter");

// Nomor HP opsional, hanya angka dengan awalan + boleh (contoh: 08123456789 / +628123456789)
const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9]{8,15}$/, "Nomor HP tidak valid")
  .optional();

// Body POST /api/auth/register (pendaftaran pemilik kos)
export const registerSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  email,
  phone,
  password,
  propertyName: z.string().trim().min(2, "Nama kos minimal 2 karakter").max(120),
});

// Body POST /api/auth/register/tenant (pendaftaran akun penghuni mandiri).
// Tidak ada propertyName: akun saja; pemilik yang kemudian menempatkan ke kamar.
export const registerTenantSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  email,
  phone,
  password,
});

// Body POST /api/auth/login
export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password wajib diisi"),
});

// Body PUT /api/auth/password
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Password lama wajib diisi"),
  newPassword: password,
});