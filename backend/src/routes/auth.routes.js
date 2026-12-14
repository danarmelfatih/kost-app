// =============================================================
// FILE   : src/routes/auth.routes.js
// FUNGSI : Peta URL modul auth -> middleware -> controller.
// DIPANGGIL OLEH : routes/index.js (dipasang di prefix /auth,
//                  sehingga URL lengkap: /api/auth/...)
// ARAH   : URL -> (authLimiter / authenticate) -> auth.controller.js
// =============================================================

import { Router } from "express";
import * as controller from "../controllers/auth.controller.js";
import { authenticate } from "../middlewares/auth.js";
import { authLimiter } from "../middlewares/rateLimit.js";

const router = Router();

// Publik (dibatasi percobaannya)
router.post("/register", authLimiter, controller.register);
router.post("/register/tenant", authLimiter, controller.registerTenant);
router.post("/login", authLimiter, controller.login);

// Wajib login
router.get("/me", authenticate, controller.me);
router.put("/password", authenticate, controller.changePassword);

export default router;