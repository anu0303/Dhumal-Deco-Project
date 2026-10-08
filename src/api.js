import { applyCatalog } from "./data/events";

// ✅ One place for the server address + login tokens.
// • On your computer (npm run dev): the backend is http://localhost:5000
// • Live website: the backend serves the site itself, so the address is the same ("")
//   (or set VITE_API_URL if the backend is hosted on a different address)
export const SERVER = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:5000" : "");
export const API = `${SERVER}/api`;

// Login tokens: customers → "token", Dhumal Decorator (admin panel) → "adminToken"
const KEYS = { customer: "token", admin: "adminToken" };

export const saveLogin = (who, token, profile) => {
  localStorage.setItem(KEYS[who], token);
  localStorage.setItem(who === "admin" ? "admin" : "user", JSON.stringify(profile));
};

export const logout = (who = "customer") => {
  localStorage.removeItem(KEYS[who]);
  localStorage.removeItem(who === "admin" ? "admin" : "user");
};

export const isLoggedIn = (who = "customer") => !!localStorage.getItem(KEYS[who]) && !!localStorage.getItem(who === "admin" ? "admin" : "user");

// fetch() that sends the login token. If the server says the login expired → back to the login page.
const withToken = (who) => async (url, options = {}) => {
  const token = localStorage.getItem(KEYS[who]);
  const res = await fetch(url, {
    ...options,
    headers: { ...(options.headers || {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (res.status === 401) {
    logout(who);
    window.location.href = who === "admin" ? "/admin" : "/login";
  }
  return res;
};

export const authFetch = withToken("customer"); // customer pages
export const adminFetch = withToken("admin"); // admin panel

// ✅ Packages & prices come from the database (the admin edits them) — loaded when the site opens
export const loadCatalog = async () => {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const rows = await fetch(`${API}/catalog`, { signal: controller.signal }).then((r) => r.json());
    clearTimeout(timer);
    applyCatalog(rows);
  } catch {
    /* server not reachable → the starting catalogue in events.js is shown */
  }
};
