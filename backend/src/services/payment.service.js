// =============================================================
// FILE   : src/services/payment.service.js
// FUNGSI : Logika bisnis pembayaran:
//          - penghuni mengunggah bukti  -> tagihan "menunggu_konfirmasi"
//          - pemilik konfirmasi         -> tagihan "lunas"
//          - pemilik menolak            -> tagihan kembali "belum_bayar"/"terlambat"
//          - pemilik mencatat tunai     -> langsung "lunas"
//          Setiap perubahan status memakai TRANSAKSI dan mengunci baris
//          tagihan (FOR UPDATE), sehingga dua request bersamaan tidak bisa
//          memproses tagihan yang sama dua kali.
// DIPANGGIL OLEH : controllers/payment.controller.js
// ARAH   : services/property.service.js (cari kos pemilik)
//          -> tabel payments, invoices, tenants, rooms, users lewat config/db.js
// =============================================================

import { pool, query } from "../config/db.js";
import { HttpError } from "../utils/httpError.js";
import { getOwnerPropertyId } from "./property.service.js";

// "Hari ini" menurut WIB (database memakai UTC)
const TODAY = "(now() AT TIME ZONE 'Asia/Jakarta')::date";

// Query dasar. SENGAJA tidak menyertakan proof_file_path (lokasi file di server
// tidak boleh bocor ke client); cukup penanda has_proof.
const SELECT_PAYMENT = `
  SELECT p.id, p.invoice_id, i.period_month, i.period_year,
         u.name AS tenant_name, r.room_number,
         p.method, p.amount, p.note, p.status, p.rejection_reason,
         (p.proof_file_path IS NOT NULL) AS has_proof,
         p.confirmed_at, p.created_at, cu.name AS confirmed_by_name
  FROM payments p
  JOIN invoices i ON i.id = p.invoice_id
  JOIN tenants  t ON t.id = i.tenant_id
  JOIN users    u ON u.id = t.user_id
  JOIN rooms    r ON r.id = i.room_id
  LEFT JOIN users cu ON cu.id = p.confirmed_by
`;

// NUMERIC dikirim PostgreSQL sebagai teks; ubah ke angka
const format = (row) => ({ ...row, amount: Number(row.amount) });

// Menjalankan fungsi di dalam transaksi: sukses -> COMMIT, error -> ROLLBACK
// (semua perubahan dibatalkan). Koneksi selalu dikembalikan ke pool.
const withTransaction = async (fn) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
};

// Tagihan hanya bisa dibayar jika belum lunas, tidak sedang menunggu
// konfirmasi, dan nominalnya lebih dari 0 (constraint payments.amount > 0)
const assertPayable = (invoice) => {
  if (invoice.status === "lunas") throw new HttpError(409, "Tagihan sudah lunas");
  if (invoice.status === "menunggu_konfirmasi") {
    throw new HttpError(409, "Sudah ada bukti pembayaran yang menunggu konfirmasi");
  }
  if (Number(invoice.amount) <= 0) {
    throw new HttpError(409, "Nominal tagihan 0, tidak perlu dibayar");
  }
};

// ---------- DETAIL / DAFTAR (PEMILIK) ----------
export const getPayment = async (ownerId, paymentId) => {
  const propertyId = await getOwnerPropertyId(ownerId);
  const { rows } = await query(
    `${SELECT_PAYMENT} WHERE p.id = $1 AND r.property_id = $2`,
    [paymentId, propertyId]
  );
  // Milik pemilik lain -> 404 (bukan 403) agar keberadaannya tidak bocor
  if (!rows[0]) throw new HttpError(404, "Pembayaran tidak ditemukan");
  return format(rows[0]);
};

export const listPayments = async (ownerId, { status, invoiceId }) => {
  const propertyId = await getOwnerPropertyId(ownerId);

  // Kondisi WHERE disusun bertahap; nilai selalu lewat parameter ($n)
  const conditions = ["r.property_id = $1"];
  const params = [propertyId];
  if (status) {
    params.push(status);
    conditions.push(`p.status = $${params.length}`);
  }
  if (invoiceId) {
    params.push(invoiceId);
    conditions.push(`p.invoice_id = $${params.length}`);
  }

  const { rows } = await query(
    `${SELECT_PAYMENT} WHERE ${conditions.join(" AND ")} ORDER BY p.created_at DESC`,
    params
  );
  return rows.map(format);
};

// ---------- RIWAYAT MILIK PENGHUNI ----------
export const listMyPayments = async (userId) => {
  const { rows } = await query(
    `${SELECT_PAYMENT} WHERE t.user_id = $1 ORDER BY p.created_at DESC`,
    [userId]
  );
  return rows.map(format);
};

// ---------- NAMA FILE BUKTI ----------
// Pemilik boleh membuka bukti di kosnya; penghuni hanya bukti miliknya sendiri.
// Hasil: nama file di folder uploads (bukan path lengkap).
export const getProofFilename = async (user, paymentId) => {
  let rows;
  if (user.role === "owner") {
    const propertyId = await getOwnerPropertyId(user.id);
    ({ rows } = await query(
      `SELECT p.proof_file_path FROM payments p
       JOIN invoices i ON i.id = p.invoice_id
       JOIN rooms r ON r.id = i.room_id
       WHERE p.id = $1 AND r.property_id = $2`,
      [paymentId, propertyId]
    ));
  } else {
    ({ rows } = await query(
      `SELECT p.proof_file_path FROM payments p
       JOIN invoices i ON i.id = p.invoice_id
       JOIN tenants t ON t.id = i.tenant_id
       WHERE p.id = $1 AND t.user_id = $2`,
      [paymentId, user.id]
    ));
  }
  if (!rows[0]) throw new HttpError(404, "Pembayaran tidak ditemukan");
  if (!rows[0].proof_file_path) {
    throw new HttpError(404, "Pembayaran ini tidak memiliki bukti (dicatat tunai)");
  }
  return rows[0].proof_file_path;
};

// ---------- UPLOAD BUKTI TRANSFER (PENGHUNI) ----------
export const createTransferPayment = async (userId, { invoiceId, note }, file) => {
  try {
    return await withTransaction(async (client) => {
      // Kunci baris tagihan sekaligus pastikan tagihan ini milik penghuni yang login
      const { rows } = await client.query(
        `SELECT i.id, i.amount, i.status
         FROM invoices i JOIN tenants t ON t.id = i.tenant_id
         WHERE i.id = $1 AND t.user_id = $2
         FOR UPDATE OF i`,
        [invoiceId, userId]
      );
      const invoice = rows[0];
      if (!invoice) throw new HttpError(404, "Tagihan tidak ditemukan");
      assertPayable(invoice);

      // Nominal pembayaran = nominal tagihan; yang disimpan hanya NAMA file
      const inserted = await client.query(
        `INSERT INTO payments (invoice_id, method, amount, proof_file_path, note)
         VALUES ($1, 'transfer', $2, $3, $4) RETURNING id`,
        [invoice.id, invoice.amount, file.filename, note || null]
      );

      await client.query(
        "UPDATE invoices SET status = 'menunggu_konfirmasi' WHERE id = $1",
        [invoice.id]
      );

      // Ambil data lengkap DI DALAM transaksi: jika pengambilan gagal, seluruh
      // proses rollback sehingga tidak ada baris pembayaran yang menunjuk file
      // yang kemudian dihapus oleh controller.
      const { rows: created } = await client.query(
        `${SELECT_PAYMENT} WHERE p.id = $1 AND t.user_id = $2`,
        [inserted.rows[0].id, userId]
      );
      return format(created[0]);
    });
  } catch (err) {
    // 23505 = unique: payments_one_pending_per_invoice (migrasi 008)
    if (err.code === "23505") {
      throw new HttpError(409, "Sudah ada bukti pembayaran yang menunggu konfirmasi");
    }
    throw err;
  }
};

// Mengunci pembayaran + tagihannya (dengan cek kepemilikan kos). Dipakai confirm dan reject.
const lockPendingPayment = async (client, propertyId, paymentId) => {
  const { rows } = await client.query(
    `SELECT p.id, p.invoice_id, p.status
     FROM payments p
     JOIN invoices i ON i.id = p.invoice_id
     JOIN rooms r ON r.id = i.room_id
     WHERE p.id = $1 AND r.property_id = $2
     FOR UPDATE OF p, i`,
    [paymentId, propertyId]
  );
  if (!rows[0]) throw new HttpError(404, "Pembayaran tidak ditemukan");
  if (rows[0].status !== "menunggu") {
    throw new HttpError(409, "Pembayaran ini sudah diproses");
  }
  return rows[0];
};

// ---------- KONFIRMASI (PEMILIK) ----------
export const confirmPayment = async (ownerId, paymentId) => {
  const propertyId = await getOwnerPropertyId(ownerId);

  await withTransaction(async (client) => {
    const payment = await lockPendingPayment(client, propertyId, paymentId);
    await client.query(
      `UPDATE payments
       SET status = 'dikonfirmasi', confirmed_by = $1, confirmed_at = now()
       WHERE id = $2`,
      [ownerId, payment.id]
    );
    await client.query("UPDATE invoices SET status = 'lunas' WHERE id = $1", [payment.invoice_id]);
  });

  return getPayment(ownerId, paymentId);
};

// ---------- TOLAK (PEMILIK) ----------
export const rejectPayment = async (ownerId, paymentId, { reason }) => {
  const propertyId = await getOwnerPropertyId(ownerId);

  await withTransaction(async (client) => {
    const payment = await lockPendingPayment(client, propertyId, paymentId);
    // confirmed_by/confirmed_at dipakai juga sebagai "peninjau" dan waktu peninjauan
    await client.query(
      `UPDATE payments
       SET status = 'ditolak', rejection_reason = $1, confirmed_by = $2, confirmed_at = now()
       WHERE id = $3`,
      [reason, ownerId, payment.id]
    );
    // Tagihan kembali bisa dibayar: "terlambat" jika jatuh tempo sudah lewat, selain itu "belum_bayar"
    await client.query(
      `UPDATE invoices
       SET status = CASE WHEN due_date < ${TODAY} THEN 'terlambat' ELSE 'belum_bayar' END
       WHERE id = $1`,
      [payment.invoice_id]
    );
  });

  return getPayment(ownerId, paymentId);
};

// ---------- CATAT PEMBAYARAN TUNAI (PEMILIK) ----------
export const recordCashPayment = async (ownerId, { invoiceId, note }) => {
  const propertyId = await getOwnerPropertyId(ownerId);

  try {
    const paymentId = await withTransaction(async (client) => {
      // Kunci tagihan sekaligus pastikan tagihan ini ada di kos pemilik
      const { rows } = await client.query(
        `SELECT i.id, i.amount, i.status
         FROM invoices i JOIN rooms r ON r.id = i.room_id
         WHERE i.id = $1 AND r.property_id = $2
         FOR UPDATE OF i`,
        [invoiceId, propertyId]
      );
      const invoice = rows[0];
      if (!invoice) throw new HttpError(404, "Tagihan tidak ditemukan");
      assertPayable(invoice);

      // Tunai: tanpa bukti file, langsung terkonfirmasi oleh pemilik
      const inserted = await client.query(
        `INSERT INTO payments
           (invoice_id, method, amount, note, status, confirmed_by, confirmed_at)
         VALUES ($1, 'tunai', $2, $3, 'dikonfirmasi', $4, now()) RETURNING id`,
        [invoice.id, invoice.amount, note || null, ownerId]
      );
      await client.query("UPDATE invoices SET status = 'lunas' WHERE id = $1", [invoice.id]);
      return inserted.rows[0].id;
    });

    return getPayment(ownerId, paymentId);
  } catch (err) {
    if (err.code === "23505") throw new HttpError(409, "Tagihan ini sudah lunas");
    throw err;
  }
};