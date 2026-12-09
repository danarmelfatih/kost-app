// =============================================================
// FILE   : src/routes/invoices.routes.js
// FUNGSI : Peta URL modul tagihan -> controller. Semua route wajib login.
//          URUTAN PENTING: "/mine" (khusus penghuni) harus didaftarkan
//          SEBELUM "/:id", dan SEBELUM `requireRole("owner")` yang
//          berlaku untuk semua route sesudahnya.
// DIPANGGIL OLEH : routes/index.js (prefix /invoices -> /api/invoices)
// ARAH   : URL -> authenticate -> requireRole -> invoice.controller.js
// =============================================================

import { Router } from "express";
import * as controller from "../controllers/invoice.controller.js";
import { authenticate } from "../middlewares/auth.js";
import { requireRole } from "../middlewares/role.js";

const router = Router();

router.use(authenticate); // semua route di bawah wajib login

// --- Penghuni ---
router.get("/mine", requireRole("tenant"), controller.listMine);

// --- Pemilik (berlaku untuk semua route setelah baris ini) ---
router.use(requireRole("owner"));
router.get("/", controller.list);
router.post("/", controller.create);
router.post("/generate", controller.generate);
router.get("/:id", controller.detail);

export default router;