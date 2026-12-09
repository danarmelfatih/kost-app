// =============================================================
// FILE   : src/routes/rooms.routes.js
// FUNGSI : Peta URL modul kamar -> controller.
//          `router.use(authenticate, requireRole("owner"))` di atas
//          berlaku untuk SEMUA route di file ini: wajib login dan
//          wajib berperan owner. Penghuni akan mendapat 403.
// DIPANGGIL OLEH : routes/index.js (prefix /rooms -> /api/rooms)
// ARAH   : URL -> authenticate -> requireRole -> room.controller.js
// =============================================================

import { Router } from "express";
import * as controller from "../controllers/room.controller.js";
import { authenticate } from "../middlewares/auth.js";
import { requireRole } from "../middlewares/role.js";

const router = Router();

router.use(authenticate, requireRole("owner"));

router.get("/", controller.list);
router.post("/", controller.create);
router.get("/:id", controller.detail);
router.put("/:id", controller.update);
router.delete("/:id", controller.remove);

export default router;