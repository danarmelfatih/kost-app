// =============================================================
// tenant-history.js — riwayat pembayaran penghuni
// =============================================================
import { api, guard } from "../api.js";
import { mountTenantShell } from "../shell.js";
import {
  qs, formatDate, formatDateTime, formatRupiah, badge, escapeHtml,
  emptyState, setLoading, toast, previewProof,
} from "../ui.js";

const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const monthName = (m) => MONTHS[Number(m) - 1] || "-";

const user = guard("tenant");
if (user) {
  mountTenantShell();
  qs("#refresh-btn").addEventListener("click", load);
  load();
}

async function load() {
  setLoading(qs("#history-list"));
  try {
    const { data } = await api.get("/payments/mine");
    render(data);
  } catch (err) {
    toast(err.message, "error");
    qs("#history-list").innerHTML = emptyState("Gagal memuat riwayat", err.message);
  }
}

function render(list) {
  const el = qs("#history-list");
  if (!list.length) {
    el.innerHTML = emptyState("Belum ada pembayaran", "Riwayat akan muncul setelah Anda mengirim bukti.");
    return;
  }
  el.innerHTML = list.map(cardHtml).join("");
  el.querySelectorAll("[data-proof]").forEach((b) =>
    b.addEventListener("click", () => previewProof(b.dataset.proof))
  );
}

function cardHtml(p) {
  const rejected = p.status === "ditolak" && p.rejection_reason;
  return `<article class="card">
    <div class="row" style="justify-content:space-between;align-items:flex-start">
      <div>
        <div style="font-weight:700">${monthName(p.period_month)} ${p.period_year}</div>
        <div class="muted small">Kamar ${escapeHtml(p.room_number)} • ${formatDateTime(p.created_at)}</div>
      </div>
      <div class="row" style="gap:6px">${badge(p.method)}${badge(p.status)}</div>
    </div>
    <div class="row" style="justify-content:space-between;margin-top:14px">
      <div class="amount" style="font-size:1.2rem">${formatRupiah(p.amount)}</div>
      <div class="row" style="gap:6px">
        ${p.has_proof ? `<button class="btn btn-sm" data-proof="${p.id}" type="button">Lihat bukti</button>` : ""}
      </div>
    </div>
    ${rejected ? `<p class="small" style="margin-top:10px;color:var(--danger)">Ditolak: ${escapeHtml(p.rejection_reason)}</p>` : ""}
    ${p.note ? `<p class="muted small" style="margin-top:8px">Catatan: ${escapeHtml(p.note)}</p>` : ""}
  </article>`;
}
