// =============================================================
// tenants.js — kelola penghuni (tambah, ubah, checkout)
// =============================================================
import { api, guard } from "../api.js";
import { mountOwnerShell } from "../shell.js";
import {
  qs, formatDate, badge, escapeHtml, emptyState, setLoading,
  toast, confirmDialog, showError,
} from "../ui.js";

const user = guard("owner");
let tenants = [];
let rooms = [];
let unassigned = [];
let editingId = null;
let placingUserId = null;
let searchTimer = null;

if (user) {
  mountOwnerShell();
  init();
}

function init() {
  qs("#add-btn").addEventListener("click", () => openForm());
  qs("#cancel-btn").addEventListener("click", closeForm);
  qs("#reset-btn").addEventListener("click", closeForm);
  qs("#tenant-form").addEventListener("submit", onSubmit);
  qs("#status-filter").addEventListener("change", loadTenants);
  qs("#tenant-search").addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      loadTenants();
      loadUnassigned();
    }, 300);
  });
  loadRooms();
  loadTenants();
  loadUnassigned();
}

async function loadRooms() {
  try {
    const { data } = await api.get("/rooms?status=kosong");
    rooms = data;
    const sel = qs("#t-room");
    sel.innerHTML = rooms.length
      ? rooms
          .map((r) => `<option value="${r.id}">${escapeHtml(r.room_number)} — ${"Rp " + Number(r.price).toLocaleString("id-ID")}</option>`)
          .join("")
      : `<option value="">Tidak ada kamar kosong</option>`;
    qs("#room-hint").textContent = rooms.length
      ? "Hanya kamar kosong yang bisa dipilih."
      : "Semua kamar terisi. Tambah/ kosongkan kamar dulu.";
  } catch (err) {
    toast(err.message, "error");
  }
}

async function loadTenants() {
  setLoading(qs("#tenants-list"));
  const status = qs("#status-filter").value;
  const q = qs("#tenant-search").value.trim();
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (q) params.set("q", q);
  try {
    const { data } = await api.get(`/tenants${params.toString() ? `?${params}` : ""}`);
    tenants = data;
    render();
  } catch (err) {
    toast(err.message, "error");
    qs("#tenants-list").innerHTML = emptyState("Gagal memuat penghuni", err.message);
  }
}

async function loadUnassigned() {
  setLoading(qs("#unassigned-list"));
  const q = qs("#tenant-search").value.trim();
  try {
    const { data } = await api.get(`/tenants/unassigned${q ? `?q=${encodeURIComponent(q)}` : ""}`);
    unassigned = data;
    renderUnassigned();
  } catch (err) {
    toast(err.message, "error");
    qs("#unassigned-list").innerHTML = emptyState("Gagal memuat pendaftar", err.message);
  }
}

function renderUnassigned() {
  const el = qs("#unassigned-list");
  if (!unassigned.length) {
    const q = qs("#tenant-search").value.trim();
    el.innerHTML = q
      ? emptyState("Pendaftar tidak ditemukan", `Tidak ada pendaftar untuk pencarian "${q}".`)
      : emptyState(
          "Belum ada pendaftar baru",
          "Penghuni yang mendaftar sendiri akan muncul di sini untuk ditempatkan ke kamar."
        );
    return;
  }
  el.innerHTML = `
    <div class="table-wrap">
      <table class="tbl">
        <thead>
          <tr><th>Penghuni</th><th>Terdaftar</th><th class="text-right">Aksi</th></tr>
        </thead>
        <tbody>${unassigned.map(unassignedRowHtml).join("")}</tbody>
      </table>
    </div>`;

  el.querySelectorAll("[data-place]").forEach((b) =>
    b.addEventListener("click", () => {
      const u = unassigned.find((x) => String(x.user_id) === String(b.dataset.place));
      if (u) openForm(null, u);
    })
  );
}

function unassignedRowHtml(u) {
  return `<tr>
    <td>
      <div style="font-weight:600">${escapeHtml(u.name)}</div>
      <div class="muted small">${escapeHtml(u.email)}${u.phone ? " • " + escapeHtml(u.phone) : ""}</div>
    </td>
    <td class="nowrap">${formatDate(u.registered_at)}</td>
    <td class="text-right">
      <button class="btn btn-sm btn-primary" data-place="${u.user_id}" type="button">Tempatkan</button>
    </td>
  </tr>`;
}

function render() {
  const el = qs("#tenants-list");
  if (!tenants.length) {
    const q = qs("#tenant-search").value.trim();
    const status = qs("#status-filter").value;
    el.innerHTML = q || status
      ? emptyState("Penghuni tidak ditemukan", "Coba ubah kata kunci atau filter status.")
      : emptyState("Belum ada penghuni", "Tambahkan penghuni untuk mulai menagih.");
    return;
  }
  el.innerHTML = `
    <div class="table-wrap">
      <table class="tbl">
        <thead>
          <tr><th>Penghuni</th><th>Kamar</th><th>Masuk</th><th>Jatuh tempo</th><th>Status</th><th class="text-right">Aksi</th></tr>
        </thead>
        <tbody>${tenants.map(rowHtml).join("")}</tbody>
      </table>
    </div>`;

  el.querySelectorAll("[data-edit]").forEach((b) =>
    b.addEventListener("click", () => openForm(b.dataset.edit))
  );
  el.querySelectorAll("[data-checkout]").forEach((b) =>
    b.addEventListener("click", () => onCheckout(b.dataset.checkout))
  );
}

function rowHtml(t) {
  return `<tr>
    <td>
      <div style="font-weight:600">${escapeHtml(t.name)}</div>
      <div class="muted small">${escapeHtml(t.email)}${t.phone ? " • " + escapeHtml(t.phone) : ""}</div>
    </td>
    <td style="font-weight:600">${escapeHtml(t.room_number)}</td>
    <td class="nowrap">${formatDate(t.check_in_date)}</td>
    <td class="nowrap">Tgl ${t.due_day}</td>
    <td>${badge(t.status)}</td>
    <td class="text-right">
      <div class="row" style="justify-content:flex-end">
        ${waButton(t.phone, buildPaymentMessage(t.name, t.room_number))}
        <button class="btn btn-sm" data-edit="${t.id}" type="button">Ubah</button>
        ${t.status === "aktif"
          ? `<button class="btn btn-sm btn-danger" data-checkout="${t.id}" type="button">Keluar</button>`
          : `<span class="muted small nowrap">Keluar ${formatDate(t.check_out_date)}</span>`}
      </div>
    </td>
  </tr>`;
}

function openForm(id, placeTenant = null) {
  editingId = id || null;
  placingUserId = placeTenant ? placeTenant.user_id : null;
  resetFormState();
  qs("#form-card").classList.remove("hidden");
  qs("#form-error").textContent = "";
  qs("#form-title").textContent = editingId
    ? "Ubah penghuni"
    : placingUserId
      ? "Tempatkan penghuni"
      : "Tambah penghuni";
  qs("#tenant-form").reset();

  document.querySelectorAll(".create-only").forEach((el) => {
    el.classList.toggle("hidden", Boolean(editingId));
  });

  if (editingId) {
    const t = tenants.find((x) => String(x.id) === String(editingId));
    qs("#t-name").value = t?.name || "";
    qs("#t-phone").value = t?.phone || "";
    qs("#t-dueday").value = t?.due_day ?? "";
  } else {
    const today = new Date().toISOString().slice(0, 10);
    qs("#t-checkin").value = today;
    qs("#t-dueday").value = "";
    if (placingUserId) {
      qs("#t-name").value = placeTenant.name || "";
      qs("#t-phone").value = placeTenant.phone || "";
      qs("#t-email").value = placeTenant.email || "";
      qs("#t-name").readOnly = true;
      qs("#t-phone").readOnly = true;
      qs("#t-email").readOnly = true;
      qs("#t-password").closest(".field").classList.add("hidden");
      qs("#save-btn").textContent = "Tempatkan di kamar";
    }
    loadRooms();
  }
  qs("#form-card").scrollIntoView({ behavior: "smooth", block: "start" });
  qs("#t-name").focus();
}

function resetFormState() {
  qs("#t-name").readOnly = false;
  qs("#t-phone").readOnly = false;
  qs("#t-email").readOnly = false;
  qs("#t-password").closest(".field").classList.remove("hidden");
  qs("#save-btn").textContent = "Simpan";
}

function closeForm() {
  editingId = null;
  placingUserId = null;
  resetFormState();
  qs("#form-card").classList.add("hidden");
  qs("#tenant-form").reset();
  qs("#form-error").textContent = "";
}

async function onSubmit(e) {
  e.preventDefault();
  const errorEl = qs("#form-error");
  errorEl.textContent = "";

  const name = qs("#t-name").value.trim();
  const phone = qs("#t-phone").value.trim();
  const dueDayRaw = qs("#t-dueday").value;

  if (!name) return showError(errorEl, { message: "Nama wajib diisi." });

  const btn = qs("#save-btn");
  btn.disabled = true;
  btn.textContent = placingUserId ? "Menempatkan…" : "Menyimpan…";

  try {
    if (placingUserId) {
      const roomId = qs("#t-room").value;
      const checkInDate = qs("#t-checkin").value;
      if (!roomId) return showError(errorEl, { message: "Pilih kamar kosong." });
      if (!checkInDate) return showError(errorEl, { message: "Tanggal masuk wajib diisi." });

      const payload = { userId: placingUserId, roomId: Number(roomId), checkInDate };
      if (dueDayRaw) payload.dueDay = Number(dueDayRaw);
      await api.post("/tenants/place", payload);
      toast("Penghuni ditempatkan ke kamar.", "success");
    } else if (editingId) {
      const payload = { name, phone: phone };
      if (dueDayRaw) payload.dueDay = Number(dueDayRaw);
      await api.put(`/tenants/${editingId}`, payload);
      toast("Data penghuni diperbarui.", "success");
    } else {
      const email = qs("#t-email").value.trim();
      const password = qs("#t-password").value;
      const roomId = qs("#t-room").value;
      const checkInDate = qs("#t-checkin").value;
      if (!email) return showError(errorEl, { message: "Email wajib diisi." });
      if (!password || password.length < 8)
        return showError(errorEl, { message: "Kata sandi minimal 8 karakter." });
      if (!roomId) return showError(errorEl, { message: "Pilih kamar kosong." });
      if (!checkInDate) return showError(errorEl, { message: "Tanggal masuk wajib diisi." });

      const payload = { name, email, password, roomId: Number(roomId), checkInDate, phone };
      if (dueDayRaw) payload.dueDay = Number(dueDayRaw);
      await api.post("/tenants", payload);
      toast("Penghuni ditambahkan.", "success");
    }
    closeForm();
    loadTenants();
    loadRooms();
    loadUnassigned();
  } catch (err) {
    showError(errorEl, err);
  } finally {
    btn.disabled = false;
    btn.textContent = placingUserId ? "Tempatkan di kamar" : "Simpan";
  }
}

function buildPaymentMessage(name, room) {
  return [
    `Halo ${name},`,
    "",
    `Ini pengingat pembayaran kos kamar ${room}.`,
    "Mohon segera melakukan pembayaran dan mengunggah bukti melalui portal penghuni.",
    "",
    "Terima kasih.",
  ].join("\n");
}

function waButton(phone, message) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return `<span class="muted small">—</span>`;
  if (digits.startsWith("0")) digits = "62" + digits.slice(1);
  if (!digits.startsWith("62")) digits = "62" + digits;
  const href = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
  return `<a class="btn btn-sm" href="${href}" target="_blank" rel="noopener">WA</a>`;
}

async function onCheckout(id) {
  const t = tenants.find((x) => String(x.id) === String(id));
  const ok = await confirmDialog({
    title: "Catat penghuni keluar",
    message: `Tandai <strong>${escapeHtml(t?.name || "")}</strong> sudah keluar dari kamar ${escapeHtml(t?.room_number || "")}? Tanggal keluar memakai hari ini.`,
    confirmText: "Ya, catat keluar",
    danger: true,
  });
  if (!ok) return;
  try {
    const res = await api.post(`/tenants/${id}/checkout`, {});
    const unpaid = res?.data?.unpaidCount || 0;
    if (unpaid > 0) {
      toast(res.message || `Masih ada ${unpaid} tagihan belum lunas.`, "error", 6000);
    } else {
      toast("Penghuni dicatat keluar.", "success");
    }
    loadTenants();
    loadRooms();
  } catch (err) {
    toast(err.message, "error");
  }
}
