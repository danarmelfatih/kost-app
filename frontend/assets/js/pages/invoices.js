// =============================================================
// invoices.js — daftar, buat, dan catat tunai tagihan
// =============================================================
import { api, guard } from "../api.js";
import { mountOwnerShell } from "../shell.js";
import {
  qs, formatDate, formatRupiah, badge, escapeHtml, emptyState, setLoading,
  toast, confirmDialog, showError,
} from "../ui.js";

const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const monthName = (m) => MONTHS[Number(m) - 1] || "-";

const user = guard("owner");
let tenants = [];
let property = null;

if (user) {
  mountOwnerShell();
  init();
}

async function init() {
  fillMonthSelect(qs("#i-month"), { includeEmpty: false, selected: new Date().getMonth() + 1 });
  fillMonthSelect(qs("#f-month"), { includeEmpty: true, emptyLabel: "Semua bulan", selected: "" });
  qs("#i-year").value = new Date().getFullYear();
  const year = new Date().getFullYear();
  qs("#f-year").value = year;

  qs("#add-btn").addEventListener("click", openForm);
  qs("#cancel-btn").addEventListener("click", closeForm);
  qs("#reset-btn").addEventListener("click", closeForm);
  qs("#invoice-form").addEventListener("submit", onCreate);
  qs("#generate-btn").addEventListener("click", onGenerate);
  qs("#f-status").addEventListener("change", loadInvoices);
  qs("#f-month").addEventListener("change", loadInvoices);
  qs("#f-year").addEventListener("change", loadInvoices);

  const status = new URLSearchParams(location.search).get("status");
  if (status) qs("#f-status").value = status;

  await loadProperty();
  loadTenants();
  loadInvoices();
}

async function loadProperty() {
  try {
    const { data } = await api.get("/properties");
    property = data;
  } catch {
    property = null;
  }
}

function fillMonthSelect(sel, { includeEmpty, emptyLabel = "", selected }) {
  let html = includeEmpty ? `<option value="">${emptyLabel}</option>` : "";
  html += MONTHS.map((m, i) => `<option value="${i + 1}">${m}</option>`).join("");
  sel.innerHTML = html;
  if (selected !== undefined) sel.value = selected;
}

async function loadTenants() {
  try {
    const { data } = await api.get("/tenants?status=aktif");
    tenants = data;
    qs("#i-tenant").innerHTML = tenants.length
      ? tenants
          .map((t) => `<option value="${t.id}">${escapeHtml(t.name)} — ${escapeHtml(t.room_number)}</option>`)
          .join("")
      : `<option value="">Tidak ada penghuni aktif</option>`;
  } catch (err) {
    toast(err.message, "error");
  }
}

async function loadInvoices() {
  setLoading(qs("#invoices-list"));
  const params = new URLSearchParams();
  const status = qs("#f-status").value;
  const month = qs("#f-month").value;
  const year = qs("#f-year").value;
  if (status) params.set("status", status);
  if (month) params.set("month", month);
  if (year) params.set("year", year);

  try {
    const { data } = await api.get(`/invoices${params.toString() ? "?" + params : ""}`);
    render(data);
  } catch (err) {
    toast(err.message, "error");
    qs("#invoices-list").innerHTML = emptyState("Gagal memuat tagihan", err.message);
  }
}

function render(list) {
  const el = qs("#invoices-list");
  if (!list.length) {
    el.innerHTML = emptyState("Tidak ada tagihan", "Buat tagihan manual atau sinkronkan bulan ini.");
    return;
  }
  el.innerHTML = `
    <div class="table-wrap">
      <table class="tbl">
        <thead>
          <tr><th>Penghuni</th><th>Kamar</th><th>Periode</th><th>Jatuh tempo</th><th class="text-right">Nominal</th><th>Status</th><th class="text-right">Aksi</th></tr>
        </thead>
        <tbody>
          ${list
            .map((i) => {
              const canCash = i.status === "belum_bayar" || i.status === "terlambat";
              const unpaid = i.status !== "lunas";
              return `<tr>
                <td style="font-weight:600">${escapeHtml(i.tenant_name)}</td>
                <td>${escapeHtml(i.room_number)}</td>
                <td class="nowrap">${monthName(i.period_month)} ${i.period_year}</td>
                <td class="nowrap">${formatDate(i.due_date)}</td>
                <td class="text-right amount">${formatRupiah(i.amount)}</td>
                <td>${badge(i.status)}</td>
                <td class="text-right">
                  <div class="row" style="justify-content:flex-end">
                    ${unpaid ? waButton(i.tenant_phone, buildPaymentMessage(i)) : `<span class="muted small">Lunas</span>`}
                    ${canCash ? `<button class="btn btn-sm btn-success" data-cash="${i.id}" type="button">Catat tunai</button>` : ""}
                  </div>
                </td>
              </tr>`;
            })
            .join("")}
        </tbody>
      </table>
    </div>`;

  el.querySelectorAll("[data-cash]").forEach((b) =>
    b.addEventListener("click", () => onCash(b.dataset.cash))
  );
}

function buildPaymentMessage(i) {
  const statusNote = {
    belum_bayar: "belum dibayar",
    terlambat: "sudah terlambat",
    menunggu_konfirmasi: "sedang menunggu konfirmasi",
  }[i.status] || "belum lunas";
  const lines = [
    `Halo ${i.tenant_name},`,
    "",
    `Tagihan kos kamar ${i.room_number} periode ${monthName(i.period_month)} ${i.period_year} sebesar ${formatRupiah(i.amount)} ${statusNote}, jatuh tempo ${formatDate(i.due_date)}.`,
    property?.bank_account
      ? `Silakan transfer ke ${property.bank_name || "rekening kos"} ${property.bank_account} a.n. ${property.account_holder || "-"}, lalu unggah bukti melalui portal penghuni.`
      : "Silakan lakukan pembayaran dan unggah bukti melalui portal penghuni.",
    "",
    "Terima kasih.",
  ];
  return lines.join("\n");
}

function waButton(phone, message) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return `<span class="muted small">No. HP belum ada</span>`;
  if (digits.startsWith("0")) digits = "62" + digits.slice(1);
  if (!digits.startsWith("62")) digits = "62" + digits;
  const href = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
  return `<a class="btn btn-sm" href="${href}" target="_blank" rel="noopener">WA</a>`;
}

function openForm() {
  qs("#form-card").classList.remove("hidden");
  qs("#form-error").textContent = "";
  qs("#invoice-form").reset();
  qs("#i-year").value = new Date().getFullYear();
  qs("#i-month").value = new Date().getMonth() + 1;
  qs("#form-card").scrollIntoView({ behavior: "smooth", block: "start" });
}

function closeForm() {
  qs("#form-card").classList.add("hidden");
  qs("#form-error").textContent = "";
}

async function onCreate(e) {
  e.preventDefault();
  const errorEl = qs("#form-error");
  errorEl.textContent = "";

  const tenantId = qs("#i-tenant").value;
  const periodMonth = qs("#i-month").value;
  const periodYear = qs("#i-year").value;
  const amountRaw = qs("#i-amount").value;
  const dueDate = qs("#i-duedate").value;

  if (!tenantId) return showError(errorEl, { message: "Pilih penghuni." });
  if (!periodMonth || !periodYear)
    return showError(errorEl, { message: "Bulan dan tahun wajib diisi." });

  const payload = {
    tenantId: Number(tenantId),
    periodMonth: Number(periodMonth),
    periodYear: Number(periodYear),
  };
  if (amountRaw !== "") payload.amount = Number(amountRaw);
  if (dueDate) payload.dueDate = dueDate;

  const btn = qs("#save-btn");
  btn.disabled = true;
  btn.textContent = "Membuat…";
  try {
    await api.post("/invoices", payload);
    toast("Tagihan dibuat.", "success");
    closeForm();
    loadInvoices();
  } catch (err) {
    showError(errorEl, err);
  } finally {
    btn.disabled = false;
    btn.textContent = "Buat tagihan";
  }
}

async function onGenerate() {
  const btn = qs("#generate-btn");
  btn.disabled = true;
  btn.textContent = "Menyinkronkan…";
  try {
    const res = await api.post("/invoices/generate", {});
    const { created, markedOverdue } = res.data;
    toast(`Sinkron selesai: ${created} tagihan baru, ${markedOverdue} ditandai terlambat.`, "success");
    loadInvoices();
  } catch (err) {
    toast(err.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Sinkronkan bulan ini";
  }
}

async function onCash(id) {
  const ok = await confirmDialog({
    title: "Catat pembayaran tunai",
    message: "Tandai tagihan ini sudah dibayar <strong>tunai</strong> dan lunas?",
    confirmText: "Ya, lunas",
  });
  if (!ok) return;
  try {
    await api.post("/payments/cash", { invoiceId: Number(id) });
    toast("Pembayaran tunai dicatat.", "success");
    loadInvoices();
  } catch (err) {
    toast(err.message, "error");
  }
}
