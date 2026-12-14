// =============================================================
// tenant-upload.js — unggah bukti pembayaran (multipart)
// =============================================================
import { api, guard } from "../api.js";
import { mountTenantShell } from "../shell.js";
import {
  qs, formatRupiah, formatDate, escapeHtml, toast, showError,
} from "../ui.js";

const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const monthName = (m) => MONTHS[Number(m) - 1] || "-";
const PAYABLE = new Set(["belum_bayar", "terlambat"]);
const MAX_SIZE = 2 * 1024 * 1024;

const user = guard("tenant");
let invoices = [];

if (user) {
  mountTenantShell();
  qs("#upload-form").addEventListener("submit", onSubmit);
  qs("#invoice-select").addEventListener("change", updateInfo);
  load();
}

async function load() {
  try {
    const { data } = await api.get("/invoices/mine");
    invoices = data.filter((i) => PAYABLE.has(i.status));
    const sel = qs("#invoice-select");
    const btn = qs("#upload-btn");

    if (!invoices.length) {
      sel.innerHTML = `<option value="">Tidak ada tagihan yang perlu dibayar</option>`;
      sel.disabled = true;
      btn.disabled = true;
      qs("#invoice-info").textContent =
        "Semua tagihan sudah lunas atau sedang menunggu konfirmasi.";
      return;
    }

    sel.innerHTML = invoices
      .map(
        (i) =>
          `<option value="${i.id}">${monthName(i.period_month)} ${i.period_year} — ${formatRupiah(i.amount)}</option>`
      )
      .join("");

    const preset = new URLSearchParams(location.search).get("invoice");
    if (preset && invoices.some((i) => String(i.id) === String(preset))) {
      sel.value = preset;
    }
    updateInfo();
  } catch (err) {
    toast(err.message, "error");
  }
}

function updateInfo() {
  const id = qs("#invoice-select").value;
  const inv = invoices.find((i) => String(i.id) === String(id));
  if (!inv) {
    qs("#invoice-info").textContent = "";
    return;
  }
  qs("#invoice-info").innerHTML = `Nominal <strong>${formatRupiah(inv.amount)}</strong> • jatuh tempo ${escapeHtml(
    formatDate(inv.due_date)
  )} • Kamar ${escapeHtml(inv.room_number)}`;
}

async function onSubmit(e) {
  e.preventDefault();
  const errorEl = qs("#upload-error");
  errorEl.textContent = "";

  const invoiceId = qs("#invoice-select").value;
  const file = qs("#proof").files[0];
  const note = qs("#note").value.trim();

  if (!invoiceId) return showError(errorEl, { message: "Pilih tagihan terlebih dahulu." });
  if (!file) return showError(errorEl, { message: "Pilih berkas bukti pembayaran." });
  if (file.size > MAX_SIZE)
    return showError(errorEl, { message: "Ukuran berkas melebihi 2 MB." });
  const allowed = ["image/jpeg", "image/png", "application/pdf"];
  if (!allowed.includes(file.type))
    return showError(errorEl, { message: "Format berkas harus JPG, PNG, atau PDF." });

  const form = new FormData();
  form.append("invoiceId", invoiceId);
  form.append("proof", file);
  if (note) form.append("note", note);

  const btn = qs("#upload-btn");
  btn.disabled = true;
  btn.textContent = "Mengirim…";
  try {
    await api.upload("/payments", form);
    toast("Bukti pembayaran terkirim. Menunggu konfirmasi pemilik.", "success");
    setTimeout(() => location.replace("/tenant/history.html"), 900);
  } catch (err) {
    showError(errorEl, err);
    btn.disabled = false;
    btn.textContent = "Kirim bukti";
  }
}
