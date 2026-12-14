// =============================================================
// FILE   : src/validators/room.validator.js
// FUNGSI : Aturan validasi input modul kamar (zod), di sisi backend.
// DIPANGGIL OLEH : controllers/room.controller.js
// ARAH   : Input salah -> ZodError -> errorHandler -> client menerima 400.
//          Input benar -> data bersih diteruskan ke services/room.service.js
// =============================================================

import { z } from "zod";

// Field kamar yang boleh diisi/diubah. `status` SENGAJA tidak ada di sini:
// status kamar diatur otomatis oleh modul penghuni, bukan diketik manual.
const roomFields = {
  roomNumber: z.string().trim().min(1, "Nomor kamar wajib diisi").max(20),
  roomType: z.string().trim().max(50).optional(),
  // coerce: angka yang dikirim sebagai teks ("500000") tetap diterima
  price: z.coerce
    .number()
    .positive("Harga sewa harus lebih dari 0")
    .max(100_000_000),
  facilities: z.string().trim().max(500).optional(),
};

// Body POST /api/rooms (nomor kamar dan harga wajib)
export const createRoomSchema = z.object(roomFields);

// Body PUT /api/rooms/:id (semua field opsional, tapi minimal satu harus ada)
export const updateRoomSchema = z
  .object(roomFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, "Tidak ada data yang diubah");

// Parameter URL /:id harus bilangan bulat positif
export const idParamSchema = z.object({
  id: z.coerce
  .number({ error: "ID harus berupa angka" })
  .int("ID tidak valid")
  .positive("ID tidak valid"),
});

// Query string GET /api/rooms?status=kosong&q=A1
export const listQuerySchema = z.object({
  status: z.enum(["kosong", "terisi"]).optional(),
  q: z.string().trim().max(100).optional(),
});