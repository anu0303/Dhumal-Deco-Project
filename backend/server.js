import "dotenv/config"; // loads backend/.env (must be the first import)
import express from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import Razorpay from "razorpay";
import cors from "cors";
import crypto from "crypto"; // for signature verification (built into Node, no install needed)
import bookingRoutes from "./routes/bookingRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import contactRoutes from "./routes/contactRoutes.js";
import upiRoutes, { sendUpiDigest } from "./routes/upiRoutes.js";
import { expireQuotes } from "./quoteExpiry.js";
import { completePayment } from "./paymentService.js";
import { requireCustomer, readToken } from "./auth.js";
import { UPLOADS_DIR } from "./uploadsDir.js";
import { initCatalog, allPackages } from "./catalogService.js";
import { initHistory } from "./historyService.js";
import { initSettings } from "./settingsService.js";
import { securityHeaders, limits, corsOptions } from "./security.js";
import { initInventory } from "./routes/adminRoutes.js";
import designRoutes from "./routes/designRoutes.js";
import { initDatabase, startReminders, getBooking, getAmount, rupees, q } from "./notificationService.js";
import { optionsForBooking } from "../src/data/paymentRules.js";

const RazorpayInstance = Razorpay.default || Razorpay;
const app = express();

// ✅ MIDDLEWARE
app.disable("x-powered-by"); // don't tell visitors which server software we use
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1); // real visitor IPs behind the host's proxy
app.use(securityHeaders);
app.use(cors(corsOptions()));
app.use(express.json({ limit: "100kb" }));

// 🛡️ Limits against bots / spam (per device)
app.use("/api", limits.api);
app.post("/api/users/signup", limits.signup);
app.post("/api/users/login", limits.login);
app.post(["/api/users/forgot-password", "/api/users/resend-code"], limits.sendCode);
app.post(["/api/users/verify-email", "/api/users/reset-password"], limits.checkCode);
app.post("/api/contact", limits.contact);
app.post("/api/bookings", limits.booking);
app.post(["/api/payment/upi/start", "/api/payment/upi/submit", "/api/payment/order"], limits.payment);

// ✅ ROUTES
app.use("/api/bookings", bookingRoutes);
app.use("/api/users", userRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/designs", designRoutes);
app.use("/api/payment/upi", upiRoutes); // UPI QR code payments (default)

// ✅ Packages & prices (set by the admin) — the website loads them when it opens
app.get("/api/catalog", async (req, res) => {
  try {
    res.json((await allPackages()).filter((p) => Number(p.active) === 1));
  } catch (err) {
    res.status(500).json({ error: "Could not load packages" });
  }
});

// 🔒 Customers' reference photos for custom themes are PRIVATE: they open only with a signed link that the
// admin panel gets (valid 1 day). Without it → "not found". Design photos (uploads/designs) stay public.
app.get("/uploads/custom/:file", (req, res) => {
  const file = String(req.params.file);
  const ok = readToken(req.query.t);
  if (!/^[\w.-]+$/.test(file) || ok?.role !== "photo" || ok.file !== file) return res.status(404).json({ error: "Not found" });
  res.set("Cache-Control", "private, max-age=3600");
  res.sendFile(path.join(UPLOADS_DIR, "custom", file), (err) => err && !res.headersSent && res.status(404).end());
});
// Only the decorator's design photos are public — anything else in uploads/ is never served
app.use("/uploads/designs", express.static(path.join(UPLOADS_DIR, "designs")));
app.use("/uploads", (req, res) => res.status(404).json({ error: "Not found" }));

// ✅ Live website: the backend also serves the built React site (npm run build → dist/),
// so the whole website runs as ONE app on one address (e.g. https://dhumaldeco.com)
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");
if (fs.existsSync(path.join(distDir, "index.html"))) {
  app.use(express.static(distDir));
  app.get(/^\/(?!api\/|uploads\/).*/, (req, res) => res.sendFile(path.join(distDir, "index.html")));
  console.log("🌐 Serving the website from dist/");
}

// ✅ Create tables/columns if missing + start upcoming-event reminders
initDatabase()
  .then(() => Promise.all([initCatalog(), initInventory(), initHistory(), initSettings()]))
  .then(() => startReminders())
  .then(() => {
    // ☀️ Morning summary of UPI payments still to check (checked hourly, sent once a day after 9 am)
    sendUpiDigest();
    setInterval(sendUpiDigest, 60 * 60 * 1000);
    // ⏳ custom theme requests nobody answered → reminder, then expire (frees the date)
    expireQuotes();
    setInterval(expireQuotes, 60 * 60 * 1000);
  })
  .catch((err) => console.error("❌ Database setup failed:", err.message));

// Errors (e.g. broken JSON in a request) → a clear JSON message instead of an HTML error page
app.use((err, req, res, next) => {
  console.error("❌", err.message);
  res.status(err.status || 500).json({ error: err.expose ? err.message : "Something went wrong", message: "Something went wrong" });
});

// ✅ SERVER
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});

// ---------------------------------------------------------------------------------------------
// Razorpay (optional). Used only when PAYMENT_MODE=razorpay in backend/.env and the Razorpay
// account has UPI enabled. By default the website uses UPI QR payments (routes/upiRoutes.js).
// ---------------------------------------------------------------------------------------------
// Razorpay keys come from backend/.env (never commit real keys to GitHub)
const razorpay = new RazorpayInstance({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

// ✅ STEP 1: Create Razorpay Order
// The amount is worked out here from the booking in the database (never from the browser):
//   option = "advance" (50% while booking) | "balance" (rest, after the event)  (see src/data/paymentRules.js)
//   Each order is at most ₹1,00,000 (UPI limit) — bigger advances/balances are paid in parts.
app.post("/api/payment/order", requireCustomer, async (req, res) => {
  const { bookingId, option } = req.body;
  console.log(`📦 Creating Razorpay order for booking ${bookingId} (${option})`);

  try {
    const booking = await getBooking(bookingId);
    if (!booking || booking.email !== req.auth.email) return res.status(404).json({ error: "Booking not found" });

    const total = getAmount(booking.package);
    const chosen = optionsForBooking(booking, total).find((o) => o.type === option);
    if (!chosen) return res.status(400).json({ error: "This payment option is not available for this booking" });

    const order = await razorpay.orders.create({
      amount: chosen.amount * 100, // convert to paise
      currency: "INR",
      receipt: `booking_${booking.id}_${Date.now()}`,
      notes: { bookingId: String(booking.id), type: chosen.type, customer: booking.name },
    });

    // Remember exactly what this order is for — checked again after payment
    await q(
      `INSERT INTO payments (booking_id, amount, type, method, status, razorpay_order_id)
       VALUES (?, ?, ?, 'UPI', 'Created', ?)`,
      [booking.id, chosen.amount, chosen.type, order.id]
    );

    console.log("✅ Order created:", order.id, rupees(chosen.amount));
    res.json({ ...order, key: process.env.RAZORPAY_KEY_ID, type: chosen.type });
  } catch (err) {
    console.error("❌ Order creation failed:", err);
    res.status(500).json({ error: "Could not start the payment. Please try again." });
  }
});

// ✅ STEP 2: Verify Razorpay Payment Signature
// This is the REAL security check — confirms payment is genuine & not tampered
app.post("/api/payment/verify", requireCustomer, async (req, res) => {
  const { razorpay_payment_id, razorpay_order_id, razorpay_signature, bookingId } = req.body;

  console.log("🔍 Verifying payment for booking:", bookingId);

  try {
    // Razorpay signature = HMAC SHA256 of "order_id|payment_id" using key_secret
    const generatedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (generatedSignature !== razorpay_signature) {
      // ❌ Signatures don't match = payment tampered or fake
      console.error("❌ Signature mismatch! Payment may be fraudulent.");
      return res.status(400).json({ success: false, error: "Invalid payment signature" });
    }

    // The order we created in STEP 1 tells us the real amount and type
    const [pay] = await q(
      "SELECT * FROM payments WHERE razorpay_order_id = ? AND booking_id = ?",
      [razorpay_order_id, bookingId]
    );
    if (!pay) return res.status(404).json({ success: false, error: "Payment order not found" });
    if (pay.status === "Paid") return res.json({ success: true, paymentId: pay.id }); // already recorded

    console.log("✅ Signature verified! Payment is genuine.");

    // Ask Razorpay which UPI ID paid (shown on the receipt). Not critical if it fails.
    let upiId = null;
    try {
      const payment = await razorpay.payments.fetch(razorpay_payment_id);
      upiId = payment.vpa || null;
      console.log(`💳 Paid via ${payment.method}${upiId ? ` (${upiId})` : ""}`);
      if (payment.method && payment.method !== "upi") console.warn("⚠️ Payment was not made by UPI:", payment.method);
    } catch (e) {
      console.warn("⚠️ Could not fetch payment details:", e.error?.description || e.message || `status ${e.statusCode}`);
    }

    const { status } = await completePayment(pay, { transactionId: razorpay_payment_id, upiId });
    res.json({ success: true, paymentId: pay.id, status });
  } catch (err) {
    console.error("❌ Verification error:", err);
    res.status(500).json({ success: false, error: "Verification failed" });
  }
});
