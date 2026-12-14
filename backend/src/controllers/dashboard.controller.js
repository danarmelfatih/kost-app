// =============================================================
// FILE   : src/controllers/dashboard.controller.js
// FUNGSI : Penghubung HTTP <-> dashboard.service.js. Mengembalikan
//          ringkasan kondisi kos milik pemilik yang login.
// DIPANGGIL OLEH : routes/dashboard.routes.js
// =============================================================

import * as dashboardService from "../services/dashboard.service.js";

// GET /api/dashboard (pemilik)
export const summary = async (req, res) => {
  const data = await dashboardService.getSummary(req.user.id);
  res.json({ success: true, data });
};
