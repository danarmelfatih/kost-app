// =============================================================
// FILE   : src/db/migrate.js
// FUNGSI : Runner migrasi database. Membaca file .sql di folder
//          migrations/ (001_..., 002_..., dst), menjalankan yang BELUM
//          pernah dijalankan secara berurutan, dan mencatatnya di tabel
//          `schema_migrations`. Aman dijalankan berulang kali.
// DIPANGGIL OLEH : perintah manual `bun run migrate`, atau di Docker:
//                  `docker compose exec api bun run migrate`
//                  (BUKAN dari server.js, sengaja dijalankan terpisah)
// ARAH   : Membaca db/migrations/*.sql -> mengeksekusi ke PostgreSQL via
//          config/db.js. Setiap file dijalankan dalam satu transaksi:
//          gagal di tengah = dibatalkan semua (ROLLBACK).
// =============================================================

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "../config/db.js";

// Lokasi folder migrations (relatif terhadap file ini; di ES modules
// __dirname tidak tersedia, jadi dibuat dari import.meta.url)
const migrationsDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "migrations"
);

// 1) Buat tabel pencatat migrasi jika belum ada
await pool.query(`
  CREATE TABLE IF NOT EXISTS schema_migrations (
    name       TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )
`);

// 2) Ambil daftar file .sql (diurutkan nama) dan daftar yang sudah dijalankan
const files = (await readdir(migrationsDir)).filter((f) => f.endsWith(".sql")).sort();
const { rows } = await pool.query("SELECT name FROM schema_migrations");
const alreadyApplied = new Set(rows.map((r) => r.name));

// 3) Jalankan satu per satu yang belum pernah dijalankan
for (const file of files) {
  if (alreadyApplied.has(file)) continue; // lewati yang sudah

  const sql = await readFile(path.join(migrationsDir, file), "utf8");
  const client = await pool.connect(); // satu koneksi khusus agar transaksi konsisten

  try {
    await client.query("BEGIN");
    await client.query(sql); // isi file migrasi
    await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
    await client.query("COMMIT");
    console.log("Migrasi dijalankan:", file);
  } catch (err) {
    await client.query("ROLLBACK"); // batalkan semua perubahan file ini
    console.error("Migrasi GAGAL:", file, "-", err.message);
    process.exit(1);
  } finally {
    client.release(); // kembalikan koneksi ke pool
  }
}

console.log("Migrasi selesai.");
await pool.end(); // tutup pool agar proses bisa berhenti