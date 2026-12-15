// =============================================================
// settings.js — info akun + ubah kata sandi (pemilik)
// =============================================================
import { api, guard, setSession, getSession } from "../api.js";
import { mountOwnerShell } from "../shell.js";
import { qs, escapeHtml, toast, showError, statusLabel } from "../ui.js";

const user = guard("owner");
if (user) {
  mountOwnerShell();
  init();
}

function init() {
  loadAccount();
  loadProperty();
  qs("#password-form").addEventListener("submit", onChangePassword);
  qs("#property-form").addEventListener("submit", onSaveProperty);
}

async function loadAccount() {
  try {
    const { data } = await api.get("/auth/me");
    const u = data.user;
    document.querySelector("#account-info").innerHTML = `
      <dt>Nama</dt><dd>${escapeHtml(u.name)}</dd>
      <dt>Email</dt><dd>${escapeHtml(u.email)}</dd>
      <dt>Nomor HP</dt><dd>${escapeHtml(u.phone || "-")}</dd>
      <dt>Peran</dt><dd>${escapeHtml(statusLabel(u.role))}</dd>`;
    // Segarkan sesi agar nama/email di sidebar tetap akurat.
    const s = getSession();
    if (s) setSession({ ...s, user: { ...s.user, ...u } });
  } catch (err) {
    toast(err.message, "error");
  }
}

async function loadProperty() {
  try {
    const { data } = await api.get("/properties");
    qs("#p-name").value = data.name || "";
    qs("#p-address").value = data.address || "";
    qs("#p-bank-name").value = data.bank_name || "";
    qs("#p-bank-account").value = data.bank_account || "";
    qs("#p-account-holder").value = data.account_holder || "";
  } catch (err) {
    toast(err.message, "error");
  }
}

async function onSaveProperty(e) {
  e.preventDefault();
  const errorEl = qs("#property-error");
  errorEl.textContent = "";

  const name = qs("#p-name").value.trim();
  const address = qs("#p-address").value.trim();
  const bankName = qs("#p-bank-name").value.trim();
  const bankAccount = qs("#p-bank-account").value.trim();
  const accountHolder = qs("#p-account-holder").value.trim();

  if (!name) return showError(errorEl, { message: "Nama kos wajib diisi." });

  const btn = qs("#property-btn");
  btn.disabled = true;
  btn.textContent = "Menyimpan…";
  try {
    await api.put("/properties", { name, address, bankName, bankAccount, accountHolder });
    toast("Informasi kos berhasil disimpan.", "success");
  } catch (err) {
    showError(errorEl, err);
  } finally {
    btn.disabled = false;
    btn.textContent = "Simpan informasi kos";
  }
}

async function onChangePassword(e) {
  e.preventDefault();
  const errorEl = qs("#password-error");
  errorEl.textContent = "";

  const currentPassword = qs("#current-password").value;
  const newPassword = qs("#new-password").value;
  const confirm = qs("#confirm-password").value;

  if (!currentPassword) return showError(errorEl, { message: "Kata sandi saat ini wajib diisi." });
  if (newPassword.length < 8)
    return showError(errorEl, { message: "Kata sandi baru minimal 8 karakter." });
  if (newPassword !== confirm)
    return showError(errorEl, { message: "Ulangi kata sandi baru dengan benar." });

  const btn = qs("#password-btn");
  btn.disabled = true;
  btn.textContent = "Menyimpan…";
  try {
    await api.put("/auth/password", { currentPassword, newPassword });
    toast("Kata sandi berhasil diubah.", "success");
    qs("#password-form").reset();
  } catch (err) {
    showError(errorEl, err);
  } finally {
    btn.disabled = false;
    btn.textContent = "Simpan kata sandi";
  }
}
