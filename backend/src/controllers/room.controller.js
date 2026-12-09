// =============================================================
// FILE   : src/controllers/room.controller.js
// FUNGSI : Penghubung HTTP <-> logika kamar. Tiap fungsi:
//          validasi input (zod) -> panggil service -> kirim JSON.
//          `req.user.id` adalah pemilik yang login (diisi middlewares/auth.js).
// DIPANGGIL OLEH : routes/rooms.routes.js
// ARAH   : validators/room.validator.js -> services/room.service.js
//          -> respons JSON ke frontend
// =============================================================

import * as roomService from "../services/room.service.js";
import {
  createRoomSchema,
  updateRoomSchema,
  idParamSchema,
  listQuerySchema,
} from "../validators/room.validator.js";

// GET /api/rooms?status=kosong
export const list = async (req, res) => {
  const filters = listQuerySchema.parse(req.query);
  const data = await roomService.listRooms(req.user.id, filters);
  res.json({ success: true, data });
};

// GET /api/rooms/:id
export const detail = async (req, res) => {
  const { id } = idParamSchema.parse(req.params);
  const data = await roomService.getRoom(req.user.id, id);
  res.json({ success: true, data });
};

// POST /api/rooms
export const create = async (req, res) => {
  const input = createRoomSchema.parse(req.body ?? {});
  const data = await roomService.createRoom(req.user.id, input);
  res.status(201).json({ success: true, message: "Kamar berhasil ditambahkan", data });
};

// PUT /api/rooms/:id
export const update = async (req, res) => {
  const { id } = idParamSchema.parse(req.params);
  const input = updateRoomSchema.parse(req.body ?? {});
  const data = await roomService.updateRoom(req.user.id, id, input);
  res.json({ success: true, message: "Kamar berhasil diubah", data });
};

// DELETE /api/rooms/:id
export const remove = async (req, res) => {
  const { id } = idParamSchema.parse(req.params);
  await roomService.deleteRoom(req.user.id, id);
  res.json({ success: true, message: "Kamar berhasil dihapus" });
};