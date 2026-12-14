// =============================================================
// FILE   : src/controllers/tenant.controller.js
// FUNGSI : Penghubung HTTP <-> logika penghuni. Tiap fungsi:
//          validasi input (zod) -> panggil service -> kirim JSON.
//          `req.user.id` adalah pemilik yang login (diisi middlewares/auth.js).
// DIPANGGIL OLEH : routes/tenants.routes.js
// ARAH   : validators/tenant.validator.js -> services/tenant.service.js
//          -> respons JSON ke frontend
// =============================================================

import * as tenantService from "../services/tenant.service.js";
import { idParamSchema } from "../validators/room.validator.js"; // aturan :id sama persis, dipakai ulang
import {
  createTenantSchema,
  placeTenantSchema,
  updateTenantSchema,
  checkoutSchema,
  listQuerySchema,
} from "../validators/tenant.validator.js";

// GET /api/tenants?status=aktif
export const list = async (req, res) => {
  const filters = listQuerySchema.parse(req.query);
  const data = await tenantService.listTenants(req.user.id, filters);
  res.json({ success: true, data });
};

// GET /api/tenants/unassigned — penghuni daftar mandiri yang belum punya kamar
export const unassigned = async (req, res) => {
  const { q } = listQuerySchema.parse(req.query);
  const data = await tenantService.listUnassignedTenants(req.user.id, { q });
  res.json({ success: true, data });
};

// POST /api/tenants/place — tempatkan akun tenant yang sudah ada ke kamar
export const place = async (req, res) => {
  const input = placeTenantSchema.parse(req.body ?? {});
  const data = await tenantService.placeExistingTenant(req.user.id, input);
  res.status(201).json({
    success: true,
    message: "Penghuni ditempatkan ke kamar",
    data,
  });
};

// GET /api/tenants/:id
export const detail = async (req, res) => {
  const { id } = idParamSchema.parse(req.params);
  const data = await tenantService.getTenant(req.user.id, id);
  res.json({ success: true, data });
};

// POST /api/tenants
export const create = async (req, res) => {
  const input = createTenantSchema.parse(req.body ?? {});
  const data = await tenantService.createTenant(req.user.id, input);
  res.status(201).json({ success: true, message: "Penghuni berhasil didaftarkan", data });
};

// PUT /api/tenants/:id
export const update = async (req, res) => {
  const { id } = idParamSchema.parse(req.params);
  const input = updateTenantSchema.parse(req.body ?? {});
  const data = await tenantService.updateTenant(req.user.id, id, input);
  res.json({ success: true, message: "Data penghuni berhasil diubah", data });
};

// POST /api/tenants/:id/checkout
export const checkout = async (req, res) => {
  const { id } = idParamSchema.parse(req.params);
  const input = checkoutSchema.parse(req.body ?? {});
  const data = await tenantService.checkoutTenant(req.user.id, id, input);
  const message =
    data.unpaidCount > 0
      ? `Penghuni keluar. Peringatan: masih ada ${data.unpaidCount} tagihan belum lunas`
      : "Penghuni berhasil dicatat keluar";
  res.json({ success: true, message, data });
};