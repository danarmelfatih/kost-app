// =============================================================
// register.js — logika halaman daftar akun penghuni (mandiri)
// =============================================================
import { api, getSession, redirectForRole } from "./api.js";
import { qs, showError } from "./ui.js";

const existing = getSession();
if (existing?.token && existing?.user?.role) {
  redirectForRole(existing.user.role);
}

const form = qs("#register-form");
const errorEl = qs("#register-error");
const submitBtn = qs("#register-submit");

form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  errorEl.textContent = "";

  const name = qs("#name").value.trim();
  const email = qs("#email").value.trim();
  const phone = qs("#phone").value.trim();
  const password = qs("#password").value;
  const confirm = qs("#confirm").value;

  if (name.length < 2) {
    showError(errorEl, { message: "Nama minimal 2 karakter." });
    return;
  }
  if (!email) {
    showError(errorEl, { message: "Email wajib diisi." });
    return;
  }
  if (password.length < 8) {
    showError(errorEl, { message: "Kata sandi minimal 8 karakter." });
    return;
  }
  if (password !== confirm) {
    showError(errorEl, { message: "Ulangi kata sandi dengan benar." });
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Memproses…";

  try {
    const payload = { name, email, password };
    if (phone) payload.phone = phone;

    const res = await api.post("/auth/register/tenant", payload, { auth: false });
    const { user, token } = res.data;
    localStorage.setItem("kost.session", JSON.stringify({ user, token }));
    redirectForRole(user.role);
  } catch (err) {
    showError(errorEl, err);
    submitBtn.disabled = false;
    submitBtn.textContent = "Daftar";
  }
});
