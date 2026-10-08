import crypto from "crypto";
import { logActivity } from "./historyService.js";

// ✅ Login tokens (like JWT) — signed with AUTH_SECRET from backend/.env, built with Node's own crypto.
// After login the browser keeps the token and sends it with every request:
//   Authorization: Bearer <token>
// The server checks the signature, so nobody can fake being the admin or another customer.

let SECRET = process.env.AUTH_SECRET;
if (!SECRET || SECRET.length < 32) {
  SECRET = crypto.randomBytes(48).toString("hex");
  console.warn(
    "AUTH_SECRET missing in backend/.env — using a temporary one (everyone is logged out when the server restarts)."
  );
}

const b64 = (buf) => Buffer.from(buf).toString("base64url");
const sign = (data) => crypto.createHmac("sha256", SECRET).update(data).digest("base64url");

// payload: { role: "customer" | "admin", email, id? }
export const createToken = (payload, days = 7) => {
  const body = b64(JSON.stringify({ ...payload, exp: Date.now() + days * 86400000 }));
  return `${body}.${sign(body)}`;
};

export const readToken = (token) => {
  const [body, sig] = String(token || "").split(".");
  if (!body || !sig) return null;
  const expected = sign(body);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString());
    return data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
};

const tokenFrom = (req) => {
  const h = req.headers.authorization || "";
  return h.startsWith("Bearer ") ? h.slice(7) : null;
};

// Adds req.auth when a valid token is sent (does not block)
export const optionalAuth = (req, res, next) => {
  req.auth = readToken(tokenFrom(req));
  next();
};

// Logged-in customer (req.auth.email is THEIR email — never trust an email sent in the body)
export const requireCustomer = (req, res, next) => {
  const auth = readToken(tokenFrom(req));
  if (!auth || auth.role !== "customer") return res.status(401).json({ error: "Please log in again", message: "Please log in again" });
  req.auth = auth;
  next();
};

// Dhumal Decorator (admin panel)
export const requireAdmin = (req, res, next) => {
  const auth = readToken(tokenFrom(req));
  if (!auth || auth.role !== "admin") return res.status(401).json({ error: "Admin login required", message: "Admin login required" });
  req.auth = auth;
  next();
};

// Customer who owns the booking, or the admin
export const canSeeBooking = (auth, booking) =>
  !!auth && !!booking && (auth.role === "admin" || (auth.role === "customer" && auth.email === booking.email));

// ---------- Admin login (credentials live only on the server, in backend/.env) ----------
const ADMIN_EMAIL = () => String(process.env.ADMIN_LOGIN_EMAIL || "admin@dhumaldeco.com").trim().toLowerCase();
const ADMIN_PASSWORD = () => String(process.env.ADMIN_PASSWORD || "Admin@123");
if (!process.env.ADMIN_PASSWORD) {
  console.warn("⚠️  ADMIN_PASSWORD not set in backend/.env — using the default admin password. Change it before going live!");
}

const safeEqual = (a, b) => {
  const x = crypto.createHash("sha256").update(String(a)).digest();
  const y = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
};

const adminFails = { count: 0, lockedUntil: 0 };

export const isAdminEmail = (email) => String(email || "").trim().toLowerCase() === ADMIN_EMAIL();

export const adminLogin = (req, res) => {
  if (adminFails.lockedUntil > Date.now()) {
    const min = Math.ceil((adminFails.lockedUntil - Date.now()) / 60000);
    return res.status(429).json({ message: `Too many wrong attempts. Try again in ${min} minute${min > 1 ? "s" : ""}.` });
  }
  const email = String(req.body.email || "").trim().toLowerCase();
  const ok = safeEqual(email, ADMIN_EMAIL()) & safeEqual(req.body.password || "", ADMIN_PASSWORD());
  if (!ok) {
    adminFails.count += 1;
    if (adminFails.count >= 5) {
      adminFails.lockedUntil = Date.now() + 15 * 60000;
      adminFails.count = 0;
    }
    return res.status(401).json({ message: "Invalid admin email or password" });
  }
  adminFails.count = 0;
  const admin = { email, name: "Dhumal Decorator", role: "admin" };
  const ua = String(req.headers["user-agent"] || "");
  logActivity({ auth: { email } }, "Logged in", null, null, /Mobi|Android|iPhone|iPad/i.test(ua) ? "From a phone" : "From a computer");
  res.json({ role: "admin", token: createToken({ role: "admin", email }, 1), admin, user: admin });
};
