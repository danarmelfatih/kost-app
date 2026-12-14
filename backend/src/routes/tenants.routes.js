// =============================================================
// FILE   : src/routes/tenants.routes.js
// FUNGSI : Peta URL modul penghuni -> controller. Seluruh route wajib
//          login dan wajib role owner (penghuni yang mencoba akan dapat 403).
// DIPANGGIL OLEH : routes/index.js (prefix /tenants -> /api/tenants)
// ARAH   : URL -> authenticate -> requireRole -> tenant.controller.js
// =============================================================

import { Router } from "express";
import * as controller from "../controllers/tenant.controller.js";
import { authenticate } from "../middlewares/auth.js";
import { requireRole } from "../middlewares/role.js";

const router = Router();

router.use(authenticate, requireRole("owner"));

router.get("/", controller.list);
router.get("/unassigned", controller.unassigned); // harus sebelum /:id
router.post("/", controller.create);
router.post("/place", controller.place); // harus sebelum /:id/checkout
router.get("/:id", controller.detail);
router.put("/:id", controller.update);
router.post("/:id/checkout", controller.checkout);

export default router;