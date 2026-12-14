// =============================================================
// FILE   : src/app.js
// FUNGSI : Merakit aplikasi Express: keamanan (helmet, CORS, rate limit),
//          pembaca body JSON, daftar route, dan penanganan error.
//          Hanya MEMBUAT app; tidak menjalankan server (itu tugas server.js).
//          Pemisahan ini memudahkan pengujian endpoint tanpa membuka port.
// DIPANGGIL OLEH : server.js
// ARAH   : Request masuk -> middleware keamanan -> routes/index.js
//          -> (controller) -> respons; error -> errorHandler
// =============================================================

import express from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { env } from "./config/env.js";
import routes from "./routes/index.js";
import { notFound, errorHandler } from "./middlewares/errorHandler.js";

const app = express();

// Aplikasi berjalan di belakang Nginx (reverse proxy), jadi percayai header
// X-Forwarded-For agar rate limit membaca IP asli pengunjung, bukan IP Nginx
app.set("trust proxy", 1);

// Helmet: menambah header keamanan HTTP standar
app.use(helmet());

// CORS: di production hanya origin yang terdaftar di CORS_ORIGIN (boleh lebih
// dari satu, dipisah koma) yang boleh memanggil API. Di development semua
// origin lokal diizinkan agar UI bisa dibuka lewat localhost, 127.0.0.1, atau IP LAN.
const allowedOrigins = env.CORS_ORIGIN.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Tanpa Origin: permintaan langsung (curl, health check) tetap dilayani
      if (!origin || env.NODE_ENV !== "production") return callback(null, true);
      return callback(null, allowedOrigins.includes(origin));
    },
  })
);

// Membaca body request berformat JSON (dibatasi 1 MB).
// Upload file bukti bayar ditangani multer di middlewares/upload.js nanti.
app.use(express.json({ limit: "1mb" }));

// Rate limit umum: maks 300 request per 15 menit per IP.
// (Limit lebih ketat khusus login akan dibuat di middlewares/rateLimit.js)
app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, limit: 300 }));

// Semua endpoint API ada di bawah prefix /api -> routes/index.js
app.use("/api", routes);

// DUA TERAKHIR (urutan penting):
app.use(notFound); // URL tidak dikenal -> 404
app.use(errorHandler); // semua error dari atas berakhir di sini

export default app;