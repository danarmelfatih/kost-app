// =============================================================
// boot.js — halaman akar: arahkan ke dashboard sesuai peran atau login
// =============================================================
import { getSession, HOME, LOGIN_PAGE } from "./api.js";

const s = getSession();
location.replace(s?.token && s?.user?.role ? HOME[s.user.role] : LOGIN_PAGE);
