// =============================================================
// FILE   : src/routes/index.js
// FUNGSI : Pintu masuk (router utama) semua endpoint API. Saat ini baru
//          berisi /health; route lain (auth, rooms, tenants, invoices,
//          payments, dashboard) akan didaftarkan di sini satu per satu.
// DIPANGGIL OLEH : app.js, dipasang di prefix "/api"
//                  (jadi URL lengkapnya: /api/health)
// ARAH   : Meneruskan request ke controller masing-masing modul nanti;
//          untuk /health langsung mengecek koneksi ke database
// =============================================================

import { Router } from "express";
import { query } from "../config/db.js";

const router = Router();

// GET /api/health
// Dipakai untuk memastikan API dan database hidup (cek manual, monitoring,
// dan nanti healthcheck Docker). Express 5 menangani error async otomatis.
router.get("/health", async (req, res) => {
  await query("SELECT 1"); // kalau database mati, error diteruskan ke errorHandler
  res.json({ success: true, status: "ok", db: "connected" });
});

// Contoh pendaftaran route modul lain (diaktifkan saat filenya dibuat):
// import authRoutes from "./auth.routes.js";
// router.use("/auth", authRoutes);

export default router;