// =============================================================
// FILE   : src/routes/payments.routes.js
// FUNGSI : Peta URL modul pembayaran -> controller. Urutan penting:
//          1) route penghuni, 2) route yang boleh diakses keduanya (proof),
//          3) `requireRole("owner")` yang berlaku untuk semua route sesudahnya.
//          Pada POST "/", requireRole dijalankan SEBELUM uploadProof, supaya
//          akun yang bukan penghuni tidak bisa menaruh file di server.
// DIPANGGIL OLEH : routes/index.js (prefix /payments -> /api/payments)
// ARAH   : URL -> authenticate -> requireRole -> (uploadProof) -> payment.controller.js
// =============================================================

import { Router } from "express";
import * as controller from "../controllers/payment.controller.js";
import { authenticate } from "../middlewares/auth.js";
import { requireRole } from "../middlewares/role.js";
import { uploadProof } from "../middlewares/upload.js";

const router = Router();

router.use(authenticate); // semua route di bawah wajib login

// --- Penghuni ---
router.post("/", requireRole("tenant"), uploadProof, controller.create);
router.get("/mine", requireRole("tenant"), controller.listMine);

// --- Pemilik atau penghuni (controller membatasi ke bukti miliknya sendiri) ---
router.get("/:id/proof", controller.proof);

// --- Pemilik (berlaku untuk semua route setelah baris ini) ---
router.use(requireRole("owner"));
router.get("/", controller.list);
router.post("/cash", controller.cash);
router.get("/:id", controller.detail);
router.post("/:id/confirm", controller.confirm);
router.post("/:id/reject", controller.reject);

export default router;