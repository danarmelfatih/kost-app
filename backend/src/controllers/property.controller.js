// =============================================================
// FILE   : src/controllers/property.controller.js
// FUNGSI : Penghubung HTTP <-> informasi kos. Pemilik membaca/mengubah
//          nama, alamat, dan rekening tujuan transfer; penghuni membaca
//          informasi kos tempat ia tinggal (termasuk rekening).
// DIPANGGIL OLEH : routes/properties.routes.js
// ARAH   : validators/property.validator.js -> services/property.service.js
//          -> respons JSON ke frontend
// =============================================================

import * as propertyService from "../services/property.service.js";
import { updatePropertySchema } from "../validators/property.validator.js";

// GET /api/properties (pemilik)
export const getMine = async (req, res) => {
  const data = await propertyService.getOwnerProperty(req.user.id);
  res.json({ success: true, data });
};

// PUT /api/properties (pemilik)
export const update = async (req, res) => {
  const input = updatePropertySchema.parse(req.body ?? {});
  const data = await propertyService.updateOwnerProperty(req.user.id, input);
  res.json({ success: true, message: "Informasi kos berhasil diperbarui", data });
};

// GET /api/properties/mine (penghuni)
export const tenantView = async (req, res) => {
  const data = await propertyService.getTenantProperty(req.user.id);
  res.json({ success: true, data });
};
