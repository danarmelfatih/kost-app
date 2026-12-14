// =============================================================
// shell.js — membangun sidebar panel pemilik (nav + user + keluar)
// =============================================================
import { initShell } from "./ui.js";

const svg = (paths) =>
  `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

const ICONS = {
  dashboard: svg(
    '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'
  ),
  room: svg(
    '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9 21v-6h6v6"/>'
  ),
  tenants: svg(
    '<circle cx="9" cy="8" r="3.2"/><path d="M3.2 20a5.8 5.8 0 0 1 11.6 0"/><path d="M16 5.5a3 3 0 0 1 0 5.8"/><path d="M17.5 14.2A5.8 5.8 0 0 1 21 20"/>'
  ),
  invoices: svg(
    '<path d="M6 2.5h9l4 4V21a.5.5 0 0 1-.5.5h-12A.5.5 0 0 1 6 21V3a.5.5 0 0 1 .5-.5Z"/><path d="M14.5 2.5V7H19"/><path d="M9 12h6M9 16h6"/>'
  ),
  payments: svg(
    '<rect x="2.5" y="5.5" width="19" height="13" rx="2.5"/><path d="M2.5 10h19"/><path d="M6.5 15h4"/>'
  ),
  settings: svg(
    '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v2.2M12 19.3v2.2M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6"/>'
  ),
};

const NAV = [
  { key: "dashboard", href: "/owner/dashboard.html", label: "Dashboard" },
  { key: "room", href: "/owner/room.html", label: "Kamar" },
  { key: "tenants", href: "/owner/tenants.html", label: "Penghuni" },
  { key: "invoices", href: "/owner/invoices.html", label: "Tagihan" },
  { key: "payments", href: "/owner/payments.html", label: "Pembayaran" },
  { key: "settings", href: "/owner/settings.html", label: "Pengaturan" },
];

export function mountOwnerShell() {
  const el = document.querySelector("#owner-sidebar");
  if (!el) return;
  el.innerHTML = `
    <a class="brand" href="/owner/dashboard.html">
      <span class="brand-mark">K</span>
      <span class="brand-name">Kost App<small>Panel Pemilik</small></span>
    </a>
    <nav class="nav" aria-label="Menu utama">
      ${NAV.map(
        (item) =>
          `<a href="${item.href}">${ICONS[item.key]}<span>${item.label}</span></a>`
      ).join("")}
    </nav>
    <div class="sidebar-foot">
      <div class="sidebar-user">
        <strong data-user-name>-</strong>
        <span data-user-email></span>
      </div>
      <button class="btn btn-ghost" data-logout style="color:#cbd5e1;justify-content:flex-start">
        Keluar
      </button>
    </div>`;
  initShell();
}

const TENANT_NAV = [
  { key: "dashboard", href: "/tenant/home.html", label: "Beranda" },
  { key: "payments", href: "/tenant/upload.html", label: "Bayar" },
  { key: "invoices", href: "/tenant/history.html", label: "Riwayat" },
  { key: "tenants", href: "/tenant/profile.html", label: "Profil" },
];

export function mountTenantShell() {
  const el = document.querySelector("#app-sidebar");
  if (!el) return;
  el.innerHTML = `
    <a class="brand" href="/tenant/home.html">
      <span class="brand-mark">K</span>
      <span class="brand-name">Kost App<small>Panel Penghuni</small></span>
    </a>
    <nav class="nav" aria-label="Menu penghuni">
      ${TENANT_NAV.map(
        (item) =>
          `<a href="${item.href}">${ICONS[item.key]}<span>${item.label}</span></a>`
      ).join("")}
    </nav>
    <div class="sidebar-foot">
      <div class="sidebar-user">
        <strong data-user-name>-</strong>
        <span data-user-email></span>
      </div>
      <button class="btn btn-ghost" data-logout style="color:#cbd5e1;justify-content:flex-start">
        Keluar
      </button>
    </div>`;
  initShell();
}
