// =============================================================
// payments.js — verifikasi bukti pembayaran (konfirmasi/tolak)
// =============================================================
import { api, guard } from "../api.js";
import { mountOwnerShell } from "../shell.js";
import {
  qs, formatDate, formatDateTime, formatRupiah, badge, escapeHtml, emptyState,
  setLoading, toast, confirmDialog, promptDialog, previewProof,
} from "../ui.js";

const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const monthName = (m) => MONTHS[Number(m) - 1] || "-";

const user = guard("owner");
if (user) {
  mountOwnerShell();
  init();
}

function init() {
  const status = new URLSearchParams(location.search).get("status");
  if (status !== null) qs("#status-filter").value = status;
  qs("#status-filter").addEventListener("change", load);
  load();
}

async function load() {
  setLoading(qs("#payments-list"));
  const status = qs("#status-filter").value;
  try {
    const { data } = await api.get(`/payments${status ? `?status=${status}` : ""}`);
    render(data);
  } catch (err) {
    toast(err.message, "error");
    qs("#payments-list").innerHTML = emptyState("Gagal memuat pembayaran", err.message);
  }
}

function render(list) {
  const el = qs("#payments-list");
  if (!list.length) {
    el.innerHTML = emptyState("Tidak ada pembayaran", "Belum ada data untuk filter ini.");
    return;
  }
  el.innerHTML = `
    <div class="table-wrap">
      <table class="tbl">
        <thead>
          <tr><th>Penghuni</th><th>Tagihan</th><th>Metode</th><th class="text-right">Nominal</th><th>Status</th><th class="text-right">Aksi</th></tr>
        </thead>
        <tbody>
          ${list.map(rowHtml).join("")}
        </tbody>
      </table>
    </div>`;

  el.querySelectorAll("[data-proof]").forEach((b) =>
    b.addEventListener("click", () => previewProof(b.dataset.proof))
  );
  el.querySelectorAll("[data-confirm]").forEach((b) =>
    b.addEventListener("click", () => onConfirm(b.dataset.confirm))
  );
  el.querySelectorAll("[data-reject]").forEach((b) =>
    b.addEventListener("click", () => onReject(b.dataset.reject))
  );
}

function rowHtml(p) {
  const actionable = p.status === "menunggu";
  return `<tr>
    <td>
      <div style="font-weight:600">${escapeHtml(p.tenant_name)}</div>
      <div class="muted small">Kamar ${escapeHtml(p.room_number)}</div>
    </td>
    <td class="nowrap">
      <div>${monthName(p.period_month)} ${p.period_year}</div>
      <div class="muted small">${formatDate(p.created_at)}</div>
    </td>
    <td>${badge(p.method)}</td>
    <td class="text-right amount">${formatRupiah(p.amount)}</td>
    <td>
      ${badge(p.status)}
      ${p.status === "ditolak" && p.rejection_reason ? `<div class="muted small" style="margin-top:4px">${escapeHtml(p.rejection_reason)}</div>` : ""}
    </td>
    <td class="text-right">
      <div class="row" style="justify-content:flex-end">
        ${p.has_proof ? `<button class="btn btn-sm" data-proof="${p.id}" type="button">Bukti</button>` : ""}
        ${actionable && p.status === "menunggu" ? `
          <button class="btn btn-sm btn-success" data-confirm="${p.id}" type="button">Konfirmasi</button>
          <button class="btn btn-sm btn-danger" data-reject="${p.id}" type="button">Tolak</button>` : ""}
        ${!actionable ? `<span class="muted small nowrap">${p.confirmed_at ? formatDateTime(p.confirmed_at) : "—"}</span>` : ""}
      </div>
    </td>
  </tr>`;
}

async function onConfirm(id) {
  const ok = await confirmDialog({
    title: "Konfirmasi pembayaran",
    message: "Pembayaran akan ditandai lunas dan tagihan terkait berubah menjadi <strong>lunas</strong>.",
    confirmText: "Ya, konfirmasi",
  });
  if (!ok) return;
  try {
    await api.post(`/payments/${id}/confirm`, {});
    toast("Pembayaran dikonfirmasi.", "success");
    load();
  } catch (err) {
    toast(err.message, "error");
  }
}

async function onReject(id) {
  const reason = await promptDialog({
    title: "Tolak bukti pembayaran",
    label: "Alasan penolakan",
    placeholder: "Contoh: nominal tidak sesuai atau bukti tidak terbaca",
    confirmText: "Tolak bukti",
  });
  if (reason === null) return;
  try {
    await api.post(`/payments/${id}/reject`, { reason });
    toast("Bukti pembayaran ditolak.", "success");
    load();
  } catch (err) {
    toast(err.message, "error");
  }
}

