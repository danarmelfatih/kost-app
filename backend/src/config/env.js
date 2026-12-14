// =============================================================
// FILE   : src/config/env.js
// FUNGSI : Membaca dan memvalidasi semua environment variable
//          (.env atau variabel dari docker-compose) SATU KALI saat
//          aplikasi start. Jika ada yang salah/kurang, server langsung
//          berhenti supaya error ketahuan sejak awal, bukan saat runtime.
// DIPANGGIL OLEH : config/db.js, app.js, server.js
//                  (dan nanti middleware auth untuk JWT_SECRET)
// ARAH   : Mengekspor objek `env` yang sudah tervalidasi dan bertipe benar
// =============================================================

import "dotenv/config"; // memuat file .env ke process.env (diabaikan jika file tidak ada, mis. di Docker)
import { z } from "zod";

// Skema: aturan bentuk dan isi setiap variabel
const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),

  // Port internal tempat Express mendengarkan
  PORT: z.coerce.number().default(3000),

  // Alamat koneksi PostgreSQL, contoh: postgres://user:pass@host:5432/dbname
  DATABASE_URL: z.string().min(1, "DATABASE_URL wajib diisi"),

  // Kunci rahasia penanda token login (JWT); dibuat panjang agar sulit ditebak
  JWT_SECRET: z.string().min(32, "JWT_SECRET minimal 32 karakter"),
  JWT_EXPIRES_IN: z.string().default("1d"),

  // Asal (origin) frontend yang diizinkan memanggil API (dipakai CORS di app.js)
  CORS_ORIGIN: z.string().default("http://localhost:8083"),

  // --- Email (opsional) ---
  // Jika SMTP_HOST kosong: di development email hanya dicatat ke log (tidak
  // benar-benar terkirim); di production server menolak kirim sampai diisi.
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_SECURE: z
    .string()
    .default("false")
    .transform((v) => v === "true"),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  MAIL_FROM: z.string().default("Kost App <no-reply@kost-app.local>"),
});

// safeParse tidak melempar error, tapi mengembalikan hasil sukses/gagal
const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  // z.flattenError (zod v4) merapikan error menjadi { namaField: [pesan] }
  console.error("Konfigurasi env tidak valid:", z.flattenError(parsed.error).fieldErrors);
  process.exit(1); // hentikan aplikasi
}

// Data final yang dipakai seluruh aplikasi: import { env } from "./config/env.js"
export const env = parsed.data;