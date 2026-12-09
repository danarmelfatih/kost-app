// =============================================================
// FILE   : src/middlewares/role.js
// FUNGSI : Pembatas akses berdasarkan role (owner / tenant).
//          Harus dipasang SETELAH authenticate, karena membaca req.user.
// DIPANGGIL OLEH : routes, contoh:
//          router.post("/rooms", authenticate, requireRole("owner"), ...)
// ARAH   : role cocok -> lanjut ke controller; tidak cocok -> 403
// =============================================================

import { HttpError } from "../utils/httpError.js";

export const requireRole =
  (...allowedRoles) =>
  (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      throw new HttpError(403, "Anda tidak punya akses ke fitur ini");
    }
    next();
  };