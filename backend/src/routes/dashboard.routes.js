// =============================================================
// FILE   : src/routes/dashboard.routes.js
// FUNGSI : Peta URL modul dashboard -> controller. Wajib login dan
//          wajib role owner (penghuni mendapat 403).
// DIPANGGIL OLEH : routes/index.js (prefix /dashboard -> /api/dashboard)
// =============================================================

import { Router } from "express";
import * as controller from "../controllers/dashboard.controller.js";
import { authenticate } from "../middlewares/auth.js";
import { requireRole } from "../middlewares/role.js";

const router = Router();

router.use(authenticate, requireRole("owner"));
router.get("/", controller.summary);

export default router;
