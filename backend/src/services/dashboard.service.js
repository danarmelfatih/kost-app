// =============================================================
// FILE   : src/services/dashboard.service.js
// FUNGSI : Menyusun ringkasan kondisi kos untuk dashboard pemilik:
//          - pemasukan bulan berjalan (dari tagihan LUNAS periode ini)
//          - total tagihan belum dibayar
//          - jumlah kamar terisi / kosong
//          - daftar penghuni aktif yang menunggak (terlambat)
//          - daftar penghuni yang sudah keluar tapi masih ada tunggakan (historis)
//          - daftar bukti pembayaran yang menunggu konfirmasi
// DIPANGGIL OLEH : controllers/dashboard.controller.js
// ARAH   : services/property.service.js (cari kos pemilik)
//          -> tabel invoices, rooms, tenants, users, payments
// =============================================================

import { query } from "../config/db.js";
import { getOwnerPropertyId } from "./property.service.js";

// "Sekarang" menurut WIB (database memakai UTC)
const NOW = "(now() AT TIME ZONE 'Asia/Jakarta')";

export const getSummary = async (ownerId) => {
  const propertyId = await getOwnerPropertyId(ownerId);

  // Periode bulan berjalan (dipakai untuk menghitung pemasukan)
  const periodResult = await query(
    `SELECT EXTRACT(MONTH FROM ${NOW})::int AS month,
            EXTRACT(YEAR  FROM ${NOW})::int AS year`
  );
  const period = periodResult.rows[0];

  const [income, unpaid, rooms, pending, delinquents, exitedDebt] = await Promise.all([
    // Pemasukan: total tagihan LUNAS pada periode bulan ini
    query(
      `SELECT COALESCE(SUM(i.amount), 0)::float8 AS income
       FROM invoices i JOIN rooms r ON r.id = i.room_id
       WHERE r.property_id = $1
         AND i.status = 'lunas'
         AND i.period_month = $2 AND i.period_year = $3`,
      [propertyId, period.month, period.year]
    ),
    // Tagihan yang belum dibayar (belum_bayar + terlambat; menunggu konfirmasi dihitung terpisah)
    query(
      `SELECT COUNT(*)::int AS count, COALESCE(SUM(i.amount), 0)::float8 AS amount
       FROM invoices i JOIN rooms r ON r.id = i.room_id
       WHERE r.property_id = $1 AND i.status IN ('belum_bayar', 'terlambat')`,
      [propertyId]
    ),
    // Jumlah kamar: total / terisi / kosong
    query(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE status = 'terisi')::int AS occupied,
              COUNT(*) FILTER (WHERE status = 'kosong')::int AS empty
       FROM rooms WHERE property_id = $1`,
      [propertyId]
    ),
    // Bukti pembayaran menunggu konfirmasi (milik pemilik ini)
    query(
      `SELECT p.id AS payment_id, p.invoice_id,
              u.name AS tenant_name, r.room_number,
              i.period_month, i.period_year,
              p.amount::float8 AS amount,
              p.created_at
       FROM payments p
       JOIN invoices i ON i.id = p.invoice_id
       JOIN tenants  t ON t.id = i.tenant_id
       JOIN users    u ON u.id = t.user_id
       JOIN rooms    r ON r.id = i.room_id
       WHERE r.property_id = $1 AND p.status = 'menunggu'
       ORDER BY p.created_at`,
      [propertyId]
    ),
    // Tagihan belum lunas penghuni AKTIF (belum_bayar + terlambat)
    query(
      `SELECT t.id AS tenant_id, u.name AS tenant_name, u.phone, r.room_number,
              COUNT(i.id)::int AS overdue_count,
              COALESCE(SUM(i.amount), 0)::float8 AS overdue_amount,
              MIN(i.due_date)::text AS oldest_due,
              ((${NOW})::date - MIN(i.due_date))::int AS oldest_days,
              BOOL_OR(i.status = 'terlambat') AS has_overdue
       FROM tenants t
       JOIN users    u ON u.id = t.user_id
       JOIN rooms    r ON r.id = t.room_id
       JOIN invoices i ON i.tenant_id = t.id AND i.status IN ('belum_bayar', 'terlambat')
       WHERE r.property_id = $1 AND t.status = 'aktif'
       GROUP BY t.id, u.name, u.phone, r.room_number
       ORDER BY BOOL_OR(i.status = 'terlambat') DESC, MIN(i.due_date)`,
      [propertyId]
    ),
    // Penghuni KELUAR yang masih punya tunggakan (historis, tidak dihitung sbg penunggak aktif)
    query(
      `SELECT t.id AS tenant_id, u.name AS tenant_name, u.phone, r.room_number,
              COUNT(i.id)::int AS unpaid_count,
              COALESCE(SUM(i.amount), 0)::float8 AS unpaid_amount,
              to_char(t.check_out_date, 'YYYY-MM-DD') AS check_out_date
       FROM tenants t
       JOIN users    u ON u.id = t.user_id
       JOIN rooms    r ON r.id = t.room_id
       JOIN invoices i ON i.tenant_id = t.id AND i.status IN ('belum_bayar', 'terlambat')
       WHERE r.property_id = $1 AND t.status = 'keluar'
       GROUP BY t.id, u.name, u.phone, r.room_number, t.check_out_date
       ORDER BY t.check_out_date DESC NULLS LAST`,
      [propertyId]
    ),
  ]);

  return {
    period,
    incomeThisMonth: income.rows[0].income,
    unpaid: unpaid.rows[0],
    rooms: rooms.rows[0],
    pendingPayments: pending.rows,
    pendingCount: pending.rows.length,
    delinquents: delinquents.rows,
    delinquentCount: delinquents.rows.length,
    exitedWithDebt: exitedDebt.rows,
    exitedWithDebtCount: exitedDebt.rows.length,
  };
};
