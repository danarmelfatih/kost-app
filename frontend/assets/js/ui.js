// =============================================================
// ui.js — helper tampilan: format, badge, toast, dialog, kerangka
// =============================================================
import { getSession, logout, api } from "./api.js";

export function qs(sel, root = document) {
  return root.querySelector(sel);
}
export function qsa(sel, root = document) {
  return Array.from(root.querySelectorAll(sel));
}

export function formatRupiah(value) {
  const n = Number(value) || 0;
  return "Rp " + n.toLocaleString("id-ID");
}

export function formatDate(iso) {
  if (!iso) return "-";
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

export function statusLabel(status) {
  return String(status ?? "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function badge(status) {
  const safe = escapeHtml(status);
  return `<span class="badge ${safe}">${escapeHtml(statusLabel(status))}</span>`;
}

export function initials(name) {
  return String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

let toastWrap = null;
export function toast(message, type = "info", ms = 3800) {
  if (!toastWrap) {
    toastWrap = document.createElement("div");
    toastWrap.className = "toast-wrap";
    document.body.appendChild(toastWrap);
  }
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.setAttribute("role", "status");
  el.textContent = message;
  toastWrap.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity .2s";
    setTimeout(() => el.remove(), 200);
  }, ms);
}

export function confirmDialog({
  title = "Konfirmasi",
  message = "",
  confirmText = "Ya, lanjutkan",
  cancelText = "Batal",
  danger = false,
} = {}) {
  return new Promise((resolve) => {
    const dlg = document.createElement("dialog");
    dlg.className = "modal";
    dlg.innerHTML = `
      <div class="modal-body">
        <h3>${escapeHtml(title)}</h3>
        <p>${message}</p>
      </div>
      <div class="modal-actions">
        <button class="btn" data-act="cancel">${escapeHtml(cancelText)}</button>
        <button class="btn ${danger ? "btn-danger" : "btn-primary"}" data-act="ok">${escapeHtml(confirmText)}</button>
      </div>`;
    document.body.appendChild(dlg);
    dlg.addEventListener("click", (e) => {
      const act = e.target.closest("[data-act]")?.dataset.act;
      if (act) dlg.close(act);
    });
    dlg.addEventListener("close", () => {
      resolve(dlg.returnValue === "ok");
      dlg.remove();
    });
    dlg.showModal();
  });
}

// Inisialisasi kerangka pemilik: menu mobile, data user, tombol keluar,
// dan menandai menu aktif sesuai nama file.
export function initShell() {
  const sidebar = qs(".sidebar");
  const backdrop = qs(".backdrop");
  const menuBtn = qs(".menu-btn");
  if (menuBtn && sidebar) {
    const close = () => {
      sidebar.classList.remove("open");
      backdrop?.classList.remove("show");
    };
    menuBtn.addEventListener("click", () => {
      sidebar.classList.toggle("open");
      backdrop?.classList.toggle("show");
    });
    backdrop?.addEventListener("click", close);
    qsa("a", sidebar).forEach((a) => a.addEventListener("click", close));
  }

  const user = getSession()?.user;
  if (user) {
    qsa("[data-user-name]").forEach((el) => (el.textContent = user.name || "-"));
    qsa("[data-user-email]").forEach((el) => (el.textContent = user.email || ""));
    qsa("[data-user-initials]").forEach((el) => (el.textContent = initials(user.name)));
  }

  qsa("[data-logout]").forEach((btn) => btn.addEventListener("click", logout));

  const file = location.pathname.split("/").pop() || "";
  qsa(".nav a, .portal-nav a").forEach((a) => {
    const href = a.getAttribute("href") || "";
    if (file && href.endsWith(file)) a.setAttribute("aria-current", "page");
  });
}

// Tampilkan galat yang konsisten pada sebuah elemen.
export function showError(el, err) {
  if (el) el.textContent = err?.message || String(err);
}

// Isi kontainer dengan status loading/menghapus.
export function setLoading(el, text = "Memuat…") {
  if (el) el.innerHTML = `<div class="loading">${escapeHtml(text)}</div>`;
}

export function emptyState(title, hint = "") {
  return `<div class="empty"><div class="big">${escapeHtml(title)}</div>${
    hint ? `<div>${escapeHtml(hint)}</div>` : ""
  }</div>`;
}

// Dialog input teks singkat (mis. alasan penolakan). Mengembalikan string|null.
export function promptDialog({
  title = "Input",
  label = "",
  placeholder = "",
  confirmText = "Simpan",
  required = true,
  minLength = 3,
  value = "",
} = {}) {
  return new Promise((resolve) => {
    const dlg = document.createElement("dialog");
    dlg.className = "modal";
    dlg.innerHTML = `
      <div class="modal-body">
        <h3>${escapeHtml(title)}</h3>
        <div class="field">
          <label for="prompt-value">${escapeHtml(label)}</label>
          <textarea class="textarea" id="prompt-value" placeholder="${escapeHtml(placeholder)}">${escapeHtml(value)}</textarea>
          <span class="form-error" data-err></span>
        </div>
      </div>
      <div class="modal-actions">
        <button class="btn" data-act="cancel">Batal</button>
        <button class="btn btn-primary" data-act="ok">${escapeHtml(confirmText)}</button>
      </div>`;
    const textarea = dlg.querySelector("#prompt-value");
    const err = dlg.querySelector("[data-err]");
    dlg.addEventListener("click", (e) => {
      const act = e.target.closest("[data-act]")?.dataset.act;
      if (act === "cancel") dlg.close("cancel");
      if (act === "ok") {
        const v = textarea.value.trim();
        if (required && v.length < minLength) {
          err.textContent = `Minimal ${minLength} karakter.`;
          return;
        }
        dlg.__value = v;
        dlg.close("ok");
      }
    });
    dlg.addEventListener("close", () => {
      resolve(dlg.returnValue === "ok" ? dlg.__value ?? "" : null);
      dlg.remove();
    });
    document.body.appendChild(dlg);
    dlg.showModal();
    textarea.focus();
  });
}

// Pratinjau bukti pembayaran (gambar/PDF) dalam dialog. Dipakai pemilik & penghuni.
export async function previewProof(paymentId) {
  let url;
  try {
    const res = await api.raw(`/payments/${paymentId}/proof`);
    const blob = await res.blob();
    url = URL.createObjectURL(blob);
    const type = res.headers.get("content-type") || blob.type || "";

    const dlg = document.createElement("dialog");
    dlg.className = "modal";
    dlg.style.width = "min(760px, calc(100vw - 32px))";
    let media;
    if (type.startsWith("image/")) {
      media = `<img src="${url}" alt="Bukti pembayaran" style="width:100%;max-height:70vh;object-fit:contain;border-radius:8px;background:var(--surface-2)" />`;
    } else if (type.includes("pdf")) {
      media = `<iframe src="${url}" title="Bukti pembayaran" style="width:100%;height:70vh;border:1px solid var(--border);border-radius:8px"></iframe>`;
    } else {
      media = `<p class="muted">Pratinjau tidak tersedia. <a href="${url}" download>Unduh berkas</a>.</p>`;
    }
    dlg.innerHTML = `
      <div class="modal-body">
        <h3 style="margin-bottom:12px">Bukti pembayaran</h3>
        ${media}
      </div>
      <div class="modal-actions">
        <a class="btn" href="${url}" download>Unduh</a>
        <button class="btn btn-primary" data-act="close" type="button">Tutup</button>
      </div>`;
    dlg.querySelector('[data-act="close"]').addEventListener("click", () => dlg.close());
    dlg.addEventListener("close", () => {
      URL.revokeObjectURL(url);
      dlg.remove();
    });
    document.body.appendChild(dlg);
    dlg.showModal();
  } catch (err) {
    if (url) URL.revokeObjectURL(url);
    toast(err.message, "error");
  }
}
