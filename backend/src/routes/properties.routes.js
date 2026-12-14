// =============================================================
// FILE   : src/routes/properties.routes.js
// FUNGSI : Peta URL informasi kos -> controller.
//          /mine untuk penghuni; / (GET/PUT) khusus pemilik.
// DIPANGGIL OLEH : routes/index.js (prefix /properties -> /api/properties)
// =============================================================

import { Router } from "express";
import * as controller from "../controllers/property.controller.js";
import { authenticate } from "../middlewares/auth.js";
import { requireRole } from "../middlewares/role.js";

const router = Router();

router.use(authenticate);

// Harus didaftarkan sebelum route pemilik agar "/mine" tidak dianggap ":id"
router.get("/mine", requireRole("tenant"), controller.tenantView);

router.get("/", requireRole("owner"), controller.getMine);
router.put("/", requireRole("owner"), controller.update);

export default router;
