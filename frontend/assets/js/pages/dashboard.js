// =============================================================
// dashboard.js — ringkasan pemilik
// =============================================================
import { api, guard } from "../api.js";
import { mountOwnerShell } from "../shell.js";
import { formatRupiah, formatDate, escapeHtml, emptyState, toast, qs } from "../ui.js";

const user = guard("owner");
if (user) {
  mountOwnerShell();
  init();
}

function init() {
  qs("#refresh-btn")?.addEventListener("click", load);
  load();
}

async function load() {
  const btn = qs("#refresh-btn");
  if (btn) btn.disabled = true;
  try {
    const { data } = await api.get("/dashboard");
    render(data);
  } catch (err) {
    toast(err.message, "error");
    qs("#delinquents").innerHTML = emptyState("Gagal memuat data", err.message);
  } finally {
    if (btn) btn.disabled = false;
  }
}

function render(d) {
  setText("#stat-income", formatRupiah(d.incomeThisMonth));
  setText("#stat-income-sub", `Periode ${monthName(d.period?.month)} ${d.period?.year ?? ""}`);

  setText("#stat-occupied", `${d.rooms.occupied}/${d.rooms.total}`);
  setText("#stat-occupied-sub", `${d.rooms.empty} kamar kosong`);

  setText("#stat-delinquent", String(d.delinquentCount));
  setText("#stat-delinquent-sub", `Total tunggakan ${formatRupiah(d.unpaid.amount)}`);

  setText("#stat-pending", String(d.pendingCount));

  renderDelinquents(d.delinquents);
  renderRooms(d.rooms);
  renderPending(d.pendingPayments);
  renderExited(d.exitedWithDebt);
}

function renderDelinquents(list) {
  const el = qs("#delinquents");
  if (!list.length) {
    el.innerHTML = emptyState("Tidak ada penunggak aktif", "Semua tagihan terlambat sudah tertangani.");
    return;
  }
  el.innerHTML = `
    <div class="table-wrap">
      <table class="tbl">
        <thead>
          <tr><th>Penghuni</th><th>Kamar</th><th>Terlambat</th><th class="text-right">Nominal</th><th class="text-right">Ingatkan</th></tr>
        </thead>
        <tbody>
          ${list
            .map(
              (x) => `<tr>
              <td>
                <div style="font-weight:600">${escapeHtml(x.tenant_name)}</div>
                <div class="muted small">${escapeHtml(x.phone || "-")}</div>
              </td>
              <td>${escapeHtml(x.room_number)}</td>
              <td>
                <div>${x.overdue_count} tagihan</div>
                <div class="muted small">${x.oldest_days} hari (sejak ${formatDate(x.oldest_due)})</div>
              </td>
              <td class="text-right amount">${formatRupiah(x.overdue_amount)}</td>
              <td class="text-right">${waButton(
                x.phone,
                `Halo ${x.tenant_name}, kami ingin mengingatkan tagihan kos kamar ${x.room_number} sebesar ${formatRupiah(x.overdue_amount)} (${x.overdue_count} tagihan) sudah lewat jatuh tempo sejak ${formatDate(x.oldest_due)}. Mohon segera membayar dan mengunggah bukti melalui portal penghuni. Terima kasih.`
              )}</td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>
    </div>`;
}

function renderRooms(rooms) {
  const pct = rooms.total ? Math.round((rooms.occupied / rooms.total) * 100) : 0;
  qs("#rooms-summary").innerHTML = `
    <div class="row" style="justify-content:space-between;margin-bottom:8px">
      <span class="muted small">Tingkat hunian</span>
      <strong>${pct}%</strong>
    </div>
    <div style="height:10px;background:var(--surface-2);border-radius:999px;overflow:hidden;border:1px solid var(--border)">
      <div style="height:100%;width:${pct}%;background:var(--primary)"></div>
    </div>
    <dl class="kv" style="margin-top:14px">
      <dt>Total kamar</dt><dd>${rooms.total}</dd>
      <dt>Terisi</dt><dd>${rooms.occupied}</dd>
      <dt>Kosong</dt><dd>${rooms.empty}</dd>
    </dl>`;
}

function renderPending(list) {
  const el = qs("#pending");
  if (!list.length) {
    el.innerHTML = `<p class="muted small">Tidak ada bukti yang menunggu konfirmasi.</p>`;
    return;
  }
  el.innerHTML = list
    .slice(0, 5)
    .map(
      (p) => `<div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border)">
        <div>
          <div style="font-weight:600">${escapeHtml(p.tenant_name)}</div>
          <div class="muted small">Kamar ${escapeHtml(p.room_number)} • ${monthName(p.period_month)}</div>
        </div>
        <div class="amount small">${formatRupiah(p.amount)}</div>
      </div>`
    )
    .join("");
}

function renderExited(list) {
  const el = qs("#exited-debt");
  if (!list.length) {
    el.innerHTML = `<p class="muted small">Tidak ada tunggakan dari penghuni yang sudah keluar.</p>`;
    return;
  }
  el.innerHTML = list
    .map(
      (x) => `<div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border)">
        <div>
          <div style="font-weight:600">${escapeHtml(x.tenant_name)}</div>
          <div class="muted small">Kamar ${escapeHtml(x.room_number)} • keluar ${formatDate(x.check_out_date)}</div>
        </div>
        <div style="text-align:right">
          <div class="amount small" style="color:var(--danger)">${formatRupiah(x.unpaid_amount)}</div>
          ${waButton(
            x.phone,
            `Halo ${x.tenant_name}, Anda masih memiliki tunggakan kos kamar ${x.room_number} sebesar ${formatRupiah(x.unpaid_amount)}. Mohon segera menyelesaikan pembayaran. Terima kasih.`
          )}
        </div>
      </div>`
    )
    .join("");
}

// Tautan WhatsApp manual (wa.me). Nomor 08xx diubah menjadi 628xx.
function waButton(phone, message) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return `<span class="muted small">—</span>`;
  if (digits.startsWith("0")) digits = "6287727747526" + digits.slice(1);
  const href = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
  return `<a class="btn btn-sm" href="${href}" target="_blank" rel="noopener">WA</a>`;
}

function setText(sel, text) {
  const el = qs(sel);
  if (el) el.textContent = text;
}

function monthName(m) {
  const names = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember",
  ];
  return names[Number(m) - 1] || "-";
}
