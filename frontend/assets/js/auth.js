// =============================================================
// auth.js — logika halaman login
// =============================================================
import { api, getSession, redirectForRole } from "./api.js";
import { qs, showError } from "./ui.js";

const existing = getSession();
if (existing?.token && existing?.user?.role) {
  redirectForRole(existing.user.role);
}

const form = qs("#login-form");
const errorEl = qs("#login-error");
const submitBtn = qs("#login-submit");

form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  errorEl.textContent = "";
  submitBtn.disabled = true;
  submitBtn.textContent = "Memproses…";

  const email = qs("#email").value.trim();
  const password = qs("#password").value;

  if (!email || !password) {
    showError(errorEl, { message: "Email dan kata sandi wajib diisi." });
    submitBtn.disabled = false;
    submitBtn.textContent = "Masuk";
    return;
  }

  try {
    const res = await api.post("/auth/login", { email, password }, { auth: false });
    const { user, token } = res.data;
    localStorage.setItem("kost.session", JSON.stringify({ user, token }));
    redirectForRole(user.role);
  } catch (err) {
    showError(errorEl, err);
    submitBtn.disabled = false;
    submitBtn.textContent = "Masuk";
  }
});
