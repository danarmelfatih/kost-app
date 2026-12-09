// =============================================================
// FILE   : src/routes/index.js
// FUNGSI : Pintu masuk (router utama) semua endpoint API. Setiap modul
//          mendaftarkan route-nya di sini dengan sebuah prefix URL.
//          Saat ini berisi: /health, /auth, dan /rooms.
// DIPANGGIL OLEH : app.js, dipasang di prefix "/api"
// ARAH   : /health -> cek koneksi database
//          /auth   -> auth.routes.js  -> auth.controller.js
//          /rooms  -> rooms.routes.js -> room.controller.js
// =============================================================

import { Router } from "express";
import { query } from "../config/db.js";
import authRoutes from "./auth.routes.js";
import roomRoutes from "./rooms.routes.js";

const router = Router();

// GET /api/health
router.get("/health", async (req, res) => {
  await query("SELECT 1"); // kalau database mati, error diteruskan ke errorHandler
  res.json({ success: true, status: "ok", db: "connected" });
});

router.use("/auth", authRoutes); // /api/auth/...
router.use("/rooms", roomRoutes); // /api/rooms/...

// Modul berikutnya didaftarkan di sini dengan pola yang sama:
// router.use("/tenants", tenantRoutes);

export default router;