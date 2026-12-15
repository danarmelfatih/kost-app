// =============================================================
// FILE   : src/services/invoice.service.js
// FUNGSI : Logika bisnis tagihan:
//          - daftar & detail tagihan (untuk pemilik dan penghuni)
//          - pembuatan tagihan manual
//          - generateInvoices()      : pembuatan tagihan otomatis (dipakai cron)
//          - markOverdueInvoices()   : ubah status ke "terlambat" (dipakai cron)
//          Query pemilik selalu dibatasi ke kos miliknya.
// DIPANGGIL OLEH : controllers/invoice.controller.js dan jobs/index.js
// ARAH   : services/property.service.js (cari kos pemilik)
//          -> tabel invoices, tenants, rooms, users lewat config/db.js
// =============================================================

import { query } from "../config/db.js";
import { HttpError } from "../utils/httpError.js";
import { getOwnerPropertyId } from "./property.service.js";

// "Hari ini" menurut waktu Indonesia (WIB). Database memakai UTC, jadi tanpa ini
// tanggal bisa meleset sehari pada pukul 00.00-07.00 WIB.
const TODAY = "(now() AT TIME ZONE 'Asia/Jakarta')::date";

// Tagihan dibuat paling cepat sekian hari sebelum jatuh tempo
const LEAD_DAYS = 7;

// Query dasar: tagihan + nama penghuni + nomor kamar + nomor HP penghuni.
// to_char membuat kolom DATE keluar sebagai teks "2026-12-09" (aman dari pergeseran zona waktu).
const SELECT_INVOICE = `
  SELECT i.id, i.tenant_id, u.name AS tenant_name, u.phone AS tenant_phone, r.room_number,
         i.period_month, i.period_year, i.amount,
         to_char(i.due_date, 'YYYY-MM-DD') AS due_date,
         i.status, i.created_at
  FROM invoices i
  JOIN tenants t ON t.id = i.tenant_id
  JOIN users   u ON u.id = t.user_id
  JOIN rooms   r ON r.id = i.room_id
`;

const ORDER_BY = `
  ORDER BY i.period_year DESC, i.period_month DESC, i.due_date,
           length(r.room_number), r.room_number
`;

// NUMERIC dikirim PostgreSQL sebagai teks ("800000.00"); ubah ke angka
const format = (row) => ({ ...row, amount: Number(row.amount) });

const pad = (n) => String(n).padStart(2, "0");

// ---------- DAFTAR TAGIHAN (PEMILIK) ----------
export const listInvoices = async (ownerId, { status, month, year, tenantId }) => {
  const propertyId = await getOwnerPropertyId(ownerId);

  // Susun kondisi WHERE secara bertahap; nilai selalu lewat parameter ($n), bukan digabung ke teks
  const conditions = ["r.property_id = $1"];
  const params = [propertyId];
  const add = (sql, value) => {
    params.push(value);
    conditions.push(sql.replace("?", `$${params.length}`));
  };
  if (status) add("i.status = ?", status);
  if (month) add("i.period_month = ?", month);
  if (year) add("i.period_year = ?", year);
  if (tenantId) add("i.tenant_id = ?", tenantId);

  const { rows } = await query(
    `${SELECT_INVOICE} WHERE ${conditions.join(" AND ")} ${ORDER_BY}`,
    params
  );
  return rows.map(format);
};

// ---------- TAGIHAN MILIK PENGHUNI ----------
// Penghuni hanya melihat tagihan dari baris `tenants` yang terhubung ke akunnya
export const listMyInvoices = async (userId) => {
  const { rows } = await query(`${SELECT_INVOICE} WHERE t.user_id = $1 ${ORDER_BY}`, [userId]);
  return rows.map(format);
};

// ---------- DETAIL (PEMILIK) ----------
// Milik pemilik lain -> 404 (bukan 403) agar keberadaannya tidak bocor
export const getInvoice = async (ownerId, invoiceId) => {
  const propertyId = await getOwnerPropertyId(ownerId);
  const { rows } = await query(
    `${SELECT_INVOICE} WHERE i.id = $1 AND r.property_id = $2`,
    [invoiceId, propertyId]
  );
  if (!rows[0]) throw new HttpError(404, "Tagihan tidak ditemukan");
  return format(rows[0]);
};

// ---------- BUAT TAGIHAN MANUAL ----------
export const createInvoice = async (ownerId, input) => {
  const propertyId = await getOwnerPropertyId(ownerId);

  // Pastikan penghuni ada di kos pemilik ini; ambil harga kamar dan tanggal jatuh temponya
  const { rows } = await query(
    `SELECT t.id, t.room_id, t.due_day, t.status, r.price
     FROM tenants t JOIN rooms r ON r.id = t.room_id
     WHERE t.id = $1 AND r.property_id = $2`,
    [input.tenantId, propertyId]
  );
  const tenant = rows[0];
  if (!tenant) throw new HttpError(404, "Penghuni tidak ditemukan");
  if (tenant.status !== "aktif") throw new HttpError(409, "Penghuni sudah keluar");

  // Nilai bawaan jika tidak dikirim: harga kamar dan tanggal jatuh tempo penghuni
  const amount = input.amount ?? Number(tenant.price);
  const dueDate =
    input.dueDate ?? `${input.periodYear}-${pad(input.periodMonth)}-${pad(tenant.due_day)}`;

  // Tagihan Rp0 tidak bisa dibayar (constraint payments.amount > 0), jadi tolak
  // sejak awal agar tidak ada tagihan yang menggantung tanpa jalan penyelesaian.
  if (!(Number(amount) > 0)) {
    throw new HttpError(400, "Nominal tagihan harus lebih dari 0");
  }

  try {
    // Jika jatuh tempo sudah lewat, langsung berstatus "terlambat"
    const result = await query(
      `INSERT INTO invoices (tenant_id, room_id, period_month, period_year, amount, due_date, status)
       VALUES ($1, $2, $3, $4, $5, $6::date,
               CASE WHEN $6::date < ${TODAY} THEN 'terlambat' ELSE 'belum_bayar' END)
       RETURNING id`,
      [tenant.id, tenant.room_id, input.periodMonth, input.periodYear, amount, dueDate]
    );
    return getInvoice(ownerId, result.rows[0].id);
  } catch (err) {
    // 23505 = unique: invoices_period_unique (satu tagihan per penghuni per bulan)
    if (err.code === "23505") throw new HttpError(409, "Tagihan untuk periode ini sudah ada");
    throw err;
  }
};

// ---------- PEMBUATAN TAGIHAN OTOMATIS ----------
// Membuat tagihan untuk penghuni aktif pada bulan ini dan bulan depan,
// jika jatuh temponya kurang dari atau sama dengan LEAD_DAYS hari lagi
// dan tidak sebelum tanggal masuk. Aman dijalankan berulang (tidak membuat duplikat).
// propertyId: null = semua kos (dipakai cron), angka = satu kos saja (dipakai tombol pemilik).
// Mengembalikan jumlah tagihan yang baru dibuat.
export const generateInvoices = async ({ propertyId = null } = {}) => {
  const { rowCount } = await query(
    `INSERT INTO invoices (tenant_id, room_id, period_month, period_year, amount, due_date)
     SELECT t.id, t.room_id,
            EXTRACT(MONTH FROM p.period_start)::int,
            EXTRACT(YEAR  FROM p.period_start)::int,
            r.price,
            d.due_date
     FROM tenants t
     JOIN rooms r ON r.id = t.room_id
     CROSS JOIN generate_series(0, 1) AS n                       -- 0 = bulan ini, 1 = bulan depan
     CROSS JOIN LATERAL (
       SELECT date_trunc('month', ${TODAY} + make_interval(months => n))::date AS period_start
     ) p                                                         -- tanggal 1 dari bulan periode
     CROSS JOIN LATERAL (
       SELECT p.period_start + (t.due_day - 1) AS due_date
     ) d                                                         -- tanggal jatuh tempo periode itu
     WHERE t.status = 'aktif'
        AND r.price > 0                                            -- kamar tanpa harga tidak ditagih
        AND d.due_date >= t.check_in_date
        AND d.due_date <= ${TODAY} + $1::int
        AND ($2::bigint IS NULL OR r.property_id = $2::bigint)
     ON CONFLICT (tenant_id, period_month, period_year) DO NOTHING`,
    [LEAD_DAYS, propertyId]
  );
  return rowCount;
};

// ---------- TANDAI TERLAMBAT ----------
// belum_bayar + sudah lewat jatuh tempo -> terlambat.
// Tagihan "menunggu_konfirmasi" sengaja tidak disentuh (pemilik sedang memeriksa buktinya).
// Mengembalikan jumlah tagihan yang diubah.
export const markOverdueInvoices = async ({ propertyId = null } = {}) => {
  const { rowCount } = await query(
    `UPDATE invoices i SET status = 'terlambat'
     FROM rooms r
     WHERE r.id = i.room_id
       AND i.status = 'belum_bayar'
       AND i.due_date < ${TODAY}
       AND ($1::bigint IS NULL OR r.property_id = $1::bigint)`,
    [propertyId]
  );
  return rowCount;
};

// ---------- SINKRONISASI SATU KOS (tombol manual pemilik) ----------
export const syncOwnerInvoices = async (ownerId) => {
  const propertyId = await getOwnerPropertyId(ownerId);
  const created = await generateInvoices({ propertyId });
  const markedOverdue = await markOverdueInvoices({ propertyId });
  return { created, markedOverdue };
};