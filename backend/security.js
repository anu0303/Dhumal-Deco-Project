// ✅ Protection every real website needs (no extra packages to install)

// ---------- 1. Limits: stop bots from sending the same form again and again ----------
// Counts requests per visitor (IP address) in a time window. Too many → "429 Too many requests".
export const rateLimit = ({ windowMinutes, max, message }) => {
  const hits = new Map(); // ip -> { count, resetAt }
  setInterval(() => {
    const now = Date.now();
    for (const [ip, h] of hits) if (h.resetAt < now) hits.delete(ip);
  }, 10 * 60 * 1000).unref();

  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || "unknown";
    const now = Date.now();
    let h = hits.get(ip);
    if (!h || h.resetAt < now) {
      h = { count: 0, resetAt: now + windowMinutes * 60000 };
      hits.set(ip, h);
    }
    h.count += 1;
    if (h.count > max) {
      const mins = Math.max(1, Math.ceil((h.resetAt - now) / 60000));
      res.set("Retry-After", String(mins * 60));
      const text = `${message} Please try again in ${mins} minute${mins > 1 ? "s" : ""}.`;
      return res.status(429).json({ message: text, error: text });
    }
    next();
  };
};

// Limits per form (generous for real customers, too small for a bot)
export const limits = {
  signup: rateLimit({ windowMinutes: 60, max: 5, message: "Too many sign-ups from this device." }),
  login: rateLimit({ windowMinutes: 15, max: 20, message: "Too many login attempts from this device." }),
  sendCode: rateLimit({ windowMinutes: 15, max: 5, message: "Too many codes requested." }),
  checkCode: rateLimit({ windowMinutes: 15, max: 15, message: "Too many code attempts." }),
  contact: rateLimit({ windowMinutes: 60, max: 5, message: "Too many messages sent from this device." }),
  booking: rateLimit({ windowMinutes: 60, max: 10, message: "Too many bookings from this device." }),
  payment: rateLimit({ windowMinutes: 60, max: 15, message: "Too many payment attempts." }),
  api: rateLimit({ windowMinutes: 1, max: 300, message: "Too many requests." }),
};

// ---------- 2. Security headers (what the "helmet" package does) ----------
const isProd = () => process.env.NODE_ENV === "production";

// Only these outside sites may load code / styles into our pages (Google Fonts, Razorpay checkout)
const CSP = [
  "default-src 'self'",
  "script-src 'self' https://checkout.razorpay.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  "connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com",
  "frame-src https://api.razorpay.com https://checkout.razorpay.com",
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
].join("; ");

export const securityHeaders = (req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff", // browsers must not guess file types
    "X-Frame-Options": "DENY", // our pages can't be shown inside another site (click-jacking)
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(self \"https://checkout.razorpay.com\")",
    "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
  });
  if (isProd()) {
    res.set("Content-Security-Policy", CSP);
    res.set("Strict-Transport-Security", "max-age=15552000; includeSubDomains"); // HTTPS only (live site)
  }
  next();
};

// ---------- 3. Which websites may call the API ----------
// On your computer: any (the React dev server runs on another port).
// Live site: only your own address (SITE_URL), plus CORS_ORIGINS if the frontend is hosted elsewhere.
export const corsOptions = () => {
  if (!isProd()) return {};
  const allowed = [process.env.SITE_URL, ...String(process.env.CORS_ORIGINS || "").split(",")]
    .map((s) => String(s || "").trim().replace(/\/$/, ""))
    .filter(Boolean);
  if (!allowed.length) return {};
  return {
    origin: (origin, cb) => cb(null, !origin || allowed.includes(origin)),
  };
};
