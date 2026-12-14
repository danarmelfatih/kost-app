// =============================================================
// FILE   : src/controllers/auth.controller.js
// FUNGSI : Penghubung HTTP <-> logika bisnis. Setiap fungsi:
//          (1) memvalidasi body request dengan zod,
//          (2) memanggil service, (3) mengirim respons JSON.
//          Tidak ada try/catch: Express 5 meneruskan error async
//          otomatis ke middlewares/errorHandler.js.
// DIPANGGIL OLEH : routes/auth.routes.js
// ARAH   : validators/auth.validator.js -> services/auth.service.js
//          -> respons JSON ke frontend
// =============================================================

import * as authService from "../services/auth.service.js";
import {
  registerSchema,
  registerTenantSchema,
  loginSchema,
  changePasswordSchema,
} from "../validators/auth.validator.js";

// POST /api/auth/register
export const register = async (req, res) => {
  const input = registerSchema.parse(req.body ?? {}); // ?? {} : Express 5 bisa memberi body undefined
  const data = await authService.registerOwner(input);
  res.status(201).json({ success: true, message: "Registrasi berhasil", data });
};

// POST /api/auth/register/tenant
export const registerTenant = async (req, res) => {
  const input = registerTenantSchema.parse(req.body ?? {});
  const data = await authService.registerTenant(input);
  res.status(201).json({ success: true, message: "Registrasi berhasil", data });
};

// POST /api/auth/login
export const login = async (req, res) => {
  const input = loginSchema.parse(req.body ?? {});
  const data = await authService.login(input);
  res.json({ success: true, message: "Login berhasil", data });
};

// GET /api/auth/me
// req.user sudah diisi middlewares/auth.js (authenticate)
export const me = async (req, res) => {
  res.json({ success: true, data: { user: req.user } });
};

// PUT /api/auth/password
export const changePassword = async (req, res) => {
  const input = changePasswordSchema.parse(req.body ?? {});
  await authService.changePassword(req.user.id, input);
  res.json({ success: true, message: "Password berhasil diubah" });
};