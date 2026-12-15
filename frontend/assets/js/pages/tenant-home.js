// =============================================================
// tenant-home.js — daftar tagihan penghuni
// =============================================================
import { api, guard } from "../api.js";
import { mountTenantShell } from "../shell.js";
import {
  qs, formatDate, formatRupiah, badge, escapeHtml, emptyState, setLoading, toast,
} from "../ui.js";

const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const monthName = (m) => MONTHS[Number(m) - 1] || "-";
const PAYABLE = new Set(["belum_bayar", "terlambat"]);

const user = guard("tenant");
if (user) {
  mountTenantShell();
  qs("#refresh-btn").addEventListener("click", load);
  loadProperty();
  load();
}

async function loadProperty() {
  try {
    const { data } = await api.get("/properties/mine");
    qs("#property-name").textContent = data.property_name || "—";
    const bank = data.bank_name || "-";
    const account = data.bank_account || "-";
    const holder = data.account_holder || "-";
    qs("#bank-info").innerHTML = `
      <dt>Bank / e-wallet</dt><dd>${escapeHtml(bank)}</dd>
      <dt>Nomor rekening</dt><dd>${escapeHtml(account)}</dd>
      <dt>Atas nama</dt><dd>${escapeHtml(holder)}</dd>`;
    qs("#bank-note").textContent = data.bank_account
      ? "Transfer sesuai nominal tagihan lalu unggah bukti pembayaran."
      : "Rekening belum diatur pemilik. Hubungi pemilik untuk info pembayaran.";
  } catch (err) {
    qs("#property-name").textContent = "—";
    qs("#bank-note").textContent = "Informasi rekening belum tersedia.";
  }
}

async function load() {
  setLoading(qs("#invoice-list"));
  try {
    const { data } = await api.get("/invoices/mine");
    render(data);
  } catch (err) {
    toast(err.message, "error");
    qs("#invoice-list").innerHTML = emptyState("Gagal memuat tagihan", err.message);
  }
}

function render(list) {
  const active = list.filter((i) => i.status !== "lunas");
  const outstanding = active.reduce((sum, i) => sum + Number(i.amount), 0);

  qs("#outstanding").textContent = formatRupiah(outstanding);
  qs("#active-count").textContent = String(active.length);
  qs("#outstanding-sub").textContent =
    list.length === 0 ? "Belum ada tagihan" : `${active.length} tagihan belum lunas`;

  const el = qs("#invoice-list");
  if (!list.length) {
    el.innerHTML = emptyState("Belum ada tagihan", "Tagihan akan muncul di sini setelah dibuat pemilik.");
    return;
  }

  // Tagihan aktif lebih dulu, lalu lunas.
  const ordered = [...list].sort((a, b) => {
    const aLunas = a.status === "lunas" ? 1 : 0;
    const bLunas = b.status === "lunas" ? 1 : 0;
    if (aLunas !== bLunas) return aLunas - bLunas;
    return String(b.due_date).localeCompare(String(a.due_date));
  });
  el.innerHTML = ordered.map(cardHtml).join("");

  el.querySelectorAll("[data-pay]").forEach((btn) => {
    btn.addEventListener("click", () => {
      location.href = `/tenant/upload.html?invoice=${btn.dataset.pay}`;
    });
  });
}

function cardHtml(i) {
  let action = "";
  if (PAYABLE.has(i.status)) {
    action = `<button class="btn btn-primary btn-sm" data-pay="${i.id}" type="button">Upload bukti</button>`;
  } else if (i.status === "menunggu_konfirmasi") {
    action = `<span class="muted small">Menunggu konfirmasi pemilik</span>`;
  } else {
    action = `<span class="badge lunas">Lunas</span>`;
  }

  return `<article class="card">
    <div class="row" style="justify-content:space-between;align-items:flex-start">
      <div>
        <div style="font-weight:700">${monthName(i.period_month)} ${i.period_year}</div>
        <div class="muted small">Kamar ${escapeHtml(i.room_number)}</div>
      </div>
      ${badge(i.status)}
    </div>
    <div class="row" style="justify-content:space-between;margin-top:14px">
      <div class="amount" style="font-size:1.25rem">${formatRupiah(i.amount)}</div>
      <div class="muted small">Jatuh tempo ${formatDate(i.due_date)}</div>
    </div>
    <div class="row" style="justify-content:flex-end;margin-top:14px">${action}</div>
  </article>`;
}
