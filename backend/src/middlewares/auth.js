// =============================================================
// FILE   : src/middlewares/auth.js
// FUNGSI : "Satpam login". Memeriksa token JWT di header
//          `Authorization: Bearer <token>`. Jika valid, data user
//          disimpan di `req.user` supaya dipakai controller/middleware lain.
// DIPANGGIL OLEH : routes (dipasang di route yang butuh login)
//                  contoh: router.get("/me", authenticate, controller.me)
// ARAH   : Request -> authenticate -> (role.js jika perlu) -> controller
//          Gagal -> HttpError 401 -> errorHandler -> client
// =============================================================

import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { query } from "../config/db.js";
import { HttpError } from "../utils/httpError.js";

export const authenticate = async (req, res, next) => {
  // 1) Ambil token dari header "Authorization: Bearer xxxxx"
  const [scheme, token] = (req.headers.authorization || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    throw new HttpError(401, "Silakan login terlebih dahulu");
  }

  // 2) Verifikasi tanda tangan dan masa berlaku token
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch {
    throw new HttpError(
      401,
      "Sesi tidak valid atau sudah berakhir, silahkan login ulang",
    );
  }

  // 3) Cek ke database: user masih ada dan aktif? (token lama dari akun
  //    yang sudah dinonaktifkan tidak boleh tetap berlaku)
  const { rows } = await query(
    "SELECT id, name, email, phone, role, is_active FROM users WHERE id = $1",
    [payload.sub],
  );
  const user = rows[0];
  if (!user || !user.is_active) throw new HttpError(401, "Akun tidak valid");

  // 4) Simpan di request untuk dipakai langkah berikutnya
  delete user.is_active;
  req.user = user;
  next();
};
