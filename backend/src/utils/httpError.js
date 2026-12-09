// =============================================================
// FILE   : src/utils/httpError.js
// FUNGSI : Kelas error dengan kode status HTTP. Dipakai untuk
//          "melempar" error yang disengaja, contoh:
//            throw new HttpError(404, "Kamar tidak ditemukan")
// DIPANGGIL OLEH : services/, middlewares/auth.js, middlewares/role.js
//                  (dan semua modul berikutnya)
// ARAH   : Error ini ditangkap otomatis oleh middlewares/errorHandler.js
//          (membaca properti `status`) lalu dikirim ke client sebagai JSON
// =============================================================

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status; // kode HTTP: 400, 401, 403, 404, 409, ...
  }
}