// =============================================================
// rooms.js — CRUD kamar
// =============================================================
import { api, guard } from "../api.js";
import { mountOwnerShell } from "../shell.js";
import {
  qs, formatRupiah, badge, escapeHtml, emptyState, setLoading,
  toast, confirmDialog, showError,
} from "../ui.js";

const user = guard("owner");
let rooms = [];
let editingId = null;
let searchTimer = null;

if (user) {
  mountOwnerShell();
  init();
}

function init() {
  qs("#add-btn").addEventListener("click", () => openForm());
  qs("#cancel-btn").addEventListener("click", closeForm);
  qs("#reset-btn").addEventListener("click", closeForm);
  qs("#room-form").addEventListener("submit", onSubmit);
  qs("#room-search").addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(load, 300);
  });
  load();
}

async function load() {
  setLoading(qs("#rooms-list"));
  const q = qs("#room-search").value.trim();
  try {
    const { data } = await api.get(`/rooms${q ? `?q=${encodeURIComponent(q)}` : ""}`);
    rooms = data;
    render();
  } catch (err) {
    toast(err.message, "error");
    qs("#rooms-list").innerHTML = emptyState("Gagal memuat kamar", err.message);
  }
}

function render() {
  const el = qs("#rooms-list");
  if (!rooms.length) {
    const q = qs("#room-search").value.trim();
    el.innerHTML = q
      ? emptyState("Kamar tidak ditemukan", `Tidak ada kamar untuk pencarian "${q}".`)
      : emptyState("Belum ada kamar", "Tambahkan kamar pertama untuk mulai.");
    return;
  }
  el.innerHTML = `
    <div class="table-wrap">
      <table class="tbl">
        <thead>
          <tr><th>Kamar</th><th>Tipe</th><th class="text-right">Harga</th><th>Fasilitas</th><th>Status</th><th class="text-right">Aksi</th></tr>
        </thead>
        <tbody>
          ${rooms.map(rowHtml).join("")}
        </tbody>
      </table>
    </div>`;

  el.querySelectorAll("[data-edit]").forEach((btn) =>
    btn.addEventListener("click", () => openForm(btn.dataset.edit))
  );
  el.querySelectorAll("[data-delete]").forEach((btn) =>
    btn.addEventListener("click", () => onDelete(btn.dataset.delete))
  );
}

function rowHtml(r) {
  return `<tr>
    <td style="font-weight:700">${escapeHtml(r.room_number)}</td>
    <td>${escapeHtml(r.room_type || "-")}</td>
    <td class="text-right amount">${formatRupiah(r.price)}</td>
    <td class="muted small">${escapeHtml(r.facilities || "-")}</td>
    <td>${badge(r.status)}</td>
    <td class="text-right">
      <div class="row" style="justify-content:flex-end">
        <button class="btn btn-sm" data-edit="${r.id}" type="button">Ubah</button>
        <button class="btn btn-sm btn-danger" data-delete="${r.id}" type="button">Hapus</button>
      </div>
    </td>
  </tr>`;
}

function openForm(id) {
  editingId = id || null;
  qs("#form-card").classList.remove("hidden");
  qs("#form-error").textContent = "";
  qs("#form-title").textContent = editingId ? "Ubah kamar" : "Tambah kamar";

  if (editingId) {
    const r = rooms.find((x) => String(x.id) === String(editingId));
    qs("#room-number").value = r?.room_number || "";
    qs("#room-type").value = r?.room_type || "";
    qs("#room-price").value = r?.price ?? "";
    qs("#room-facilities").value = r?.facilities || "";
  } else {
    qs("#room-form").reset();
  }
  qs("#form-card").scrollIntoView({ behavior: "smooth", block: "start" });
  qs("#room-number").focus();
}

function closeForm() {
  editingId = null;
  qs("#form-card").classList.add("hidden");
  qs("#room-form").reset();
  qs("#form-error").textContent = "";
}

async function onSubmit(e) {
  e.preventDefault();
  const errorEl = qs("#form-error");
  errorEl.textContent = "";

  const payload = {
    roomNumber: qs("#room-number").value.trim(),
    price: Number(qs("#room-price").value),
  };
  const type = qs("#room-type").value.trim();
  const facilities = qs("#room-facilities").value.trim();
  payload.roomType = type;
  payload.facilities = facilities;

  if (!payload.roomNumber) return showError(errorEl, { message: "Nomor kamar wajib diisi." });
  if (!Number.isFinite(payload.price) || payload.price < 0)
    return showError(errorEl, { message: "Harga wajib diisi dengan benar." });

  const btn = qs("#save-btn");
  btn.disabled = true;
  btn.textContent = "Menyimpan…";
  try {
    if (editingId) {
      await api.put(`/rooms/${editingId}`, payload);
      toast("Kamar diperbarui.", "success");
    } else {
      await api.post("/rooms", payload);
      toast("Kamar ditambahkan.", "success");
    }
    closeForm();
    load();
  } catch (err) {
    showError(errorEl, err);
  } finally {
    btn.disabled = false;
    btn.textContent = "Simpan";
  }
}

async function onDelete(id) {
  const r = rooms.find((x) => String(x.id) === String(id));
  const ok = await confirmDialog({
    title: "Hapus kamar",
    message: `Hapus kamar <strong>${escapeHtml(r?.room_number || "")}</strong>? Tindakan ini tidak bisa dibatalkan.`,
    confirmText: "Hapus",
    danger: true,
  });
  if (!ok) return;
  try {
    await api.del(`/rooms/${id}`);
    toast("Kamar dihapus.", "success");
    load();
  } catch (err) {
    toast(err.message, "error");
  }
}
