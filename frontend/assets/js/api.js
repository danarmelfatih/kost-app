// =============================================================
// api.js — klien HTTP + manajemen sesi (JWT di localStorage)
// Dipakai semua halaman: import { api, guard, ... } from "../assets/js/api.js"
// =============================================================

export const API_BASE = "/api";

const SESSION_KEY = "kost.session";

export const HOME = {
  owner: "/owner/dashboard.html",
  tenant: "/tenant/home.html",
};
export const LOGIN_PAGE = "/login.html";

export function getSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
}
export function setSession(session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}
export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}
export function getUser() {
  return getSession()?.user ?? null;
}
export function getToken() {
  return getSession()?.token ?? null;
}

export class ApiError extends Error {
  constructor(message, status = 0, data = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

async function request(path, { method = "GET", body, form, raw = false, auth = true } = {}) {
  const headers = {};
  const opts = { method, headers };

  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  if (form) {
    opts.body = form;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(API_BASE + path, opts);
  } catch {
    throw new ApiError("Tidak dapat terhubung ke server. Periksa koneksi Anda.", 0);
  }

  if (res.status === 401 && auth) {
    clearSession();
    if (!location.pathname.endsWith("login.html") && !location.pathname.endsWith("index.html")) {
      location.replace(LOGIN_PAGE);
    }
  }

  if (raw) {
    if (!res.ok) throw new ApiError("Gagal memuat berkas.", res.status);
    return res;
  }

  let data = null;
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    try {
      data = await res.json();
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    throw new ApiError(data?.message || `Terjadi kesalahan (${res.status}).`, res.status, data);
  }
  return data;
}

export const api = {
  get: (path, opts) => request(path, { ...opts, method: "GET" }),
  post: (path, body, opts) => request(path, { ...opts, method: "POST", body }),
  put: (path, body, opts) => request(path, { ...opts, method: "PUT", body }),
  del: (path, opts) => request(path, { ...opts, method: "DELETE" }),
  upload: (path, formData) => request(path, { method: "POST", form: formData }),
  raw: (path) => request(path, { raw: true }),
};

// Jaga halaman: wajib login, opsional wajib role tertentu.
export function guard(requiredRole) {
  const session = getSession();
  if (!session?.token || !session?.user?.role) {
    location.replace(LOGIN_PAGE);
    return null;
  }
  if (requiredRole && session.user.role !== requiredRole) {
    location.replace(HOME[session.user.role] || LOGIN_PAGE);
    return null;
  }
  return session.user;
}

export function logout() {
  clearSession();
  location.replace(LOGIN_PAGE);
}

export function redirectForRole(role) {
  location.replace(HOME[role] || LOGIN_PAGE);
}
