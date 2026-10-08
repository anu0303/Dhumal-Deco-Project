import express from "express";
import { notify, getBooking, getAmount, rupees, q } from "../notificationService.js";
import { completePayment } from "../paymentService.js";
import { optionsForBooking } from "../../src/data/paymentRules.js";
import { logEvent, logActivity } from "../historyService.js";
import { requireCustomer, requireAdmin, createToken, readToken } from "../auth.js";

// ✅ UPI QR code payments — how the client wants it: customer scans a QR with any UPI app
// (Google Pay, PhonePe, Paytm, BHIM…) and the money goes straight to Dhumal Decorator's UPI ID.
//
//   1. POST /start   → website shows a QR for the exact amount (worked out here, not in the browser)
//   2. customer pays in their UPI app and enters the 12-digit UPI reference number (UTR)
//   3. POST /submit  → payment "Submitted"; decorator gets an email
//   4. admin panel: decorator checks his UPI app/bank and clicks Confirm (→ receipt email) or Reject
//
// backend/.env:  UPI_ID=dhumaldecorator@okaxis   UPI_NAME=Dhumal Decorator
const router = express.Router();

const UPI_ID = () => String(process.env.UPI_ID || "").trim();
const UPI_NAME = () => String(process.env.UPI_NAME || "Dhumal Decorator").trim();
// Website address used in email links (live site: https://your-domain.com)
const SITE_URL = () => String(process.env.SITE_URL || `http://localhost:${process.env.PORT || 5000}`).trim().replace(/\/$/, "");

// 📱 One-tap link in the decorator's email: opens a small page where he can Confirm / Reject
// this ONE payment from his phone — no need to log in to the admin panel. Valid 30 days.
const verifyLink = (payId) =>
  `${SITE_URL()}/api/payment/upi/verify/${payId}?t=${createToken({ role: "upi-verify", pid: Number(payId) }, 30)}`;

const MODE = () => (String(process.env.PAYMENT_MODE || "upi_qr").trim() === "razorpay" ? "razorpay" : "upi_qr");

// upi://pay link — the same link the QR code holds and that opens UPI apps on a phone
const upiLink = (amount, bookingId) =>
  `upi://pay?pa=${UPI_ID()}&pn=${encodeURIComponent(UPI_NAME())}` +
  `&am=${Number(amount).toFixed(2)}&cu=INR&tn=${encodeURIComponent(`DhumalDeco Booking ${bookingId}`)}`;

const ownBooking = async (bookingId, email) => {
  const b = await getBooking(bookingId);
  return b && email && b.email === email ? b : null;
};

// Website asks how payments work right now
router.get("/config", (req, res) => {
  res.json({ mode: MODE(), upiId: UPI_ID() || null, upiName: UPI_NAME() });
});

// 1️⃣ Customer chose "full" / "advance" / "balance" → QR for that amount
router.post("/start", requireCustomer, async (req, res) => {
  const { bookingId, option } = req.body;
  const { email } = req.auth;
  try {
    if (!UPI_ID()) {
      return res.status(503).json({ error: "UPI payments are not set up yet. Please choose cash or try again later." });
    }
    const booking = await ownBooking(bookingId, email);
    if (!booking) return res.status(404).json({ error: "Booking not found" });

    const [waiting] = await q("SELECT amount FROM payments WHERE booking_id = ? AND status = 'Submitted'", [booking.id]);
    if (waiting) {
      return res.status(409).json({ error: `Your payment of ${rupees(waiting.amount)} is being verified. Please wait for the confirmation email.` });
    }

    const chosen = optionsForBooking(booking, getAmount(booking.package)).find((o) => o.type === option);
    if (!chosen) return res.status(400).json({ error: "This payment option is not available for this booking" });

    // Re-use an unfinished QR for the same amount (customer refreshed the page)
    let [pay] = await q(
      "SELECT * FROM payments WHERE booking_id = ? AND status = 'Created' AND method = 'UPI' AND type = ? AND amount = ? AND razorpay_order_id IS NULL",
      [booking.id, chosen.type, chosen.amount]
    );
    if (!pay) {
      const r = await q("INSERT INTO payments (booking_id, amount, type, method, status) VALUES (?, ?, ?, 'UPI', 'Created')", [
        booking.id,
        chosen.amount,
        chosen.type,
      ]);
      pay = { id: r.insertId };
    }

    res.json({
      paymentId: pay.id,
      amount: chosen.amount,
      type: chosen.type,
      label: chosen.label,
      upiId: UPI_ID(),
      upiName: UPI_NAME(),
      link: upiLink(chosen.amount, booking.id),
    });
  } catch (err) {
    console.error("❌ UPI start failed:", err);
    res.status(500).json({ error: "Could not start the payment. Please try again." });
  }
});

// 2️⃣ Customer paid and typed the 12-digit UPI reference number (UTR)
router.post("/submit", requireCustomer, async (req, res) => {
  const { paymentId, bookingId } = req.body;
  const { email } = req.auth;
  const utr = String(req.body.utr || "").replace(/\s/g, "");
  try {
    if (!/^\d{12}$/.test(utr)) return res.status(400).json({ error: "Enter the 12-digit UPI reference number (UTR) from your UPI app" });

    const booking = await ownBooking(bookingId, email);
    if (!booking) return res.status(404).json({ error: "Booking not found" });

    const [pay] = await q("SELECT * FROM payments WHERE id = ? AND booking_id = ?", [paymentId, booking.id]);
    if (!pay || pay.status !== "Created") return res.status(400).json({ error: "This payment was already submitted" });

    const [used] = await q("SELECT id FROM payments WHERE utr = ? AND status IN ('Submitted','Paid')", [utr]);
    if (used) return res.status(409).json({ error: "This UPI reference number was already used for another payment" });

    await q("UPDATE payments SET status = 'Submitted', utr = ?, submitted_at = NOW() WHERE id = ?", [utr, pay.id]);
    logEvent(booking.id, "UPI payment submitted", "customer", `${rupees(pay.amount)} (${pay.type}) · UTR ${utr}`);

    const amount = rupees(pay.amount);
    const extra = [
      ["This payment", `${amount} (${pay.type})`],
      ["UPI reference (UTR)", utr],
    ];
    await notify({
      booking,
      recipient: "customer",
      type: "Payment",
      title: "Booking confirmed — payment received",
      subject: `Booking confirmed: ${amount} received – Booking #${booking.id}`,
      message: `Thank you! Your booking is confirmed and your date is reserved. We received your UPI payment of ${amount} (UTR ${utr}). Dhumal Decorator will match it with his account and send your final receipt — you don't need to do anything else.`,
      extraDetails: extra,
    });
    await notify({
      booking,
      recipient: "admin",
      type: "Payment",
      title: "UPI payment to verify",
      subject: `Verify UPI payment: ${amount} from ${booking.name} – Booking #${booking.id}`,
      message: `${booking.name} paid ${amount} (${pay.type}) by UPI. UTR: ${utr}. Whenever you're free, check that this amount reached your UPI app / bank, then tap the button below to confirm it (no login needed).`,
      extraDetails: extra,
      buttons: [{ label: "Check & confirm this payment", url: verifyLink(pay.id) }],
    });

    res.json({ message: "Payment submitted for verification", status: "Submitted" });
  } catch (err) {
    console.error("❌ UPI submit failed:", err);
    res.status(500).json({ error: "Could not save your payment details. Please try again." });
  }
});

// 3️⃣ Checkout page asks every few seconds "has the decorator confirmed my payment yet?"
//    → the page switches to "Payment successful" by itself the moment he clicks Confirm
router.get("/:id/status", requireCustomer, async (req, res) => {
  try {
    const [pay] = await q("SELECT id, booking_id, amount, type, status, note FROM payments WHERE id = ?", [req.params.id]);
    const booking = pay && (await ownBooking(pay.booking_id, req.auth.email));
    if (!booking) return res.status(404).json({ error: "Payment not found" });
    res.json({ status: pay.status, bookingId: pay.booking_id, amount: Number(pay.amount), reason: pay.note || null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "DB error" });
  }
});

// ---------- Admin ----------

// Payments waiting for the decorator to check
router.get("/pending", requireAdmin, async (req, res) => {
  try {
    const rows = await q(
      `SELECT p.id, p.booking_id, p.amount, p.type, p.utr, p.submitted_at,
              b.name, b.contact, b.email, b.eventType, b.date, b.package
       FROM payments p JOIN bookings b ON b.id = p.booking_id
       WHERE p.status = 'Submitted' ORDER BY p.submitted_at`
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "DB error" });
  }
});

// Shared by the admin panel and the one-tap email page
const confirmPayment = async (pay, req, how = "verified by Dhumal Decorator") => {
  const result = await completePayment(pay, { utr: pay.utr, actor: "admin", how });
  logActivity(req, "Confirmed UPI payment", "booking", pay.booking_id, `${rupees(pay.amount)} · UTR ${pay.utr}`);
  return result;
};

const rejectPayment = async (pay, reason, req) => {
  reason = String(reason || "").trim().slice(0, 200) || "We could not find this payment in our account.";
  await q("UPDATE payments SET status = 'Rejected', note = ? WHERE id = ?", [reason, pay.id]);
  logEvent(pay.booking_id, "UPI payment rejected", "admin", `${rupees(pay.amount)} · UTR ${pay.utr} · ${reason}`);
  logActivity(req, "Rejected UPI payment", "booking", pay.booking_id, `${rupees(pay.amount)} · UTR ${pay.utr} · ${reason}`);

  const booking = await getBooking(pay.booking_id);
  await notify({
    booking,
    recipient: "customer",
    type: "Payment",
    title: "Payment not verified",
    subject: `Payment of ${rupees(pay.amount)} could not be verified – Booking #${booking.id}`,
    message: `We couldn't find your UPI payment of ${rupees(pay.amount)} (UTR ${pay.utr}) in our account. Reason: ${reason} If money was deducted, reply to this email with a screenshot from your UPI app; otherwise please pay again from My Bookings.`,
  });
};

// Decorator saw the money in his UPI app → confirm (receipt email goes to the customer)
router.put("/:id/confirm", requireAdmin, async (req, res) => {
  try {
    const [pay] = await q("SELECT * FROM payments WHERE id = ?", [req.params.id]);
    if (!pay || pay.status !== "Submitted") return res.status(400).json({ error: "Nothing to confirm" });
    const result = await confirmPayment(pay, req);
    res.json({ message: "Payment confirmed", ...result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not confirm" });
  }
});

// Money not received → reject, customer is told to check and pay again
router.put("/:id/reject", requireAdmin, async (req, res) => {
  try {
    const [pay] = await q("SELECT * FROM payments WHERE id = ?", [req.params.id]);
    if (!pay || pay.status !== "Submitted") return res.status(400).json({ error: "Nothing to reject" });
    await rejectPayment(pay, req.body.reason, req);
    res.json({ message: "Payment rejected" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not reject" });
  }
});

// ---------- 📱 One-tap verify page (link in the decorator's email) ----------
// The link is signed and works for this one payment only. Opening it changes nothing —
// he must tap Confirm or Reject (so email apps that pre-open links can't confirm by accident).
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const page = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(title)} – DhumalDeco</title>
<style>
  body{margin:0;padding:0 16px;background:#FAF6F0;font-family:Arial,Helvetica,sans-serif;color:#2B1B24}
  .card{max-width:440px;margin:24px auto;background:#fff;border-radius:20px;box-shadow:0 8px 30px rgba(94,46,74,.08);overflow:hidden}
  .top{background:#5E2E4A;color:#fff;padding:16px 20px;font-weight:bold;font-size:18px}
  .top small{display:block;font-weight:normal;font-size:12px;opacity:.8}
  .in{padding:20px}
  .amt{font-size:34px;font-weight:bold;margin:4px 0 12px}
  table{width:100%;border-collapse:collapse;font-size:14px;margin-bottom:14px}
  td{padding:8px 0;border-bottom:1px solid #eee} td:first-child{color:#777}
  td:last-child{text-align:right;font-weight:bold}
  .tip{background:#FFF7E0;color:#7A5A00;border-radius:12px;padding:12px;font-size:13px;line-height:1.45;margin-bottom:16px}
  button{width:100%;border:0;border-radius:999px;padding:14px;font-size:16px;font-weight:bold;cursor:pointer;margin-top:8px}
  .ok{background:#15803d;color:#fff} .no{background:#fff;color:#be185d;border:2px solid #fbcfe8}
  input{width:100%;box-sizing:border-box;border:1px solid #ddd;border-radius:12px;padding:12px;font-size:14px;margin-top:14px}
  .done{text-align:center;font-size:15px;line-height:1.5} .big{font-size:22px;font-weight:bold;color:#5E2E4A;margin-bottom:6px}
  a{color:#5E2E4A}
</style></head><body><div class="card"><div class="top">DhumalDeco<small>Payment check</small></div><div class="in">${body}</div></div></body></html>`;

const payFromLink = async (req) => {
  const t = readToken(req.query.t || req.body?.t);
  if (!t || t.role !== "upi-verify" || String(t.pid) !== String(req.params.id)) return null;
  const [pay] = await q(
    `SELECT p.*, b.name, b.contact, b.eventType, b.date FROM payments p JOIN bookings b ON b.id = p.booking_id WHERE p.id = ?`,
    [req.params.id]
  );
  return pay || null;
};

const alreadyDone = (pay) =>
  page(
    "Already done",
    `<div class="done"><div class="big">${pay.status === "Paid" ? "Confirmed" : "Rejected"}</div>
     <p>This payment of <b>${esc(rupees(pay.amount))}</b> from ${esc(pay.name)} is already
     <b>${pay.status === "Paid" ? "confirmed" : pay.status === "Rejected" ? "rejected" : esc(pay.status)}</b>.</p>
     <p><a href="${esc(SITE_URL())}/admin/payments">Open admin panel</a></p></div>`
  );

router.get("/verify/:id", async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    const pay = await payFromLink(req);
    if (!pay) return res.status(403).send(page("Link expired", `<p class="done">This link is invalid or has expired. Please use the admin panel → Payments → UPI to Verify.</p>`));
    if (pay.status !== "Submitted") return res.send(alreadyDone(pay));
    const t = esc(req.query.t);
    res.send(
      page(
        "Confirm payment",
        `<p style="margin:0;color:#777">${esc(pay.name)} · Booking #${pay.booking_id}</p>
         <div class="amt">${esc(rupees(pay.amount))}</div>
         <table>
           <tr><td>UPI reference (UTR)</td><td>${esc(pay.utr)}</td></tr>
           <tr><td>Payment</td><td>${esc(pay.type)}</td></tr>
           <tr><td>Event</td><td>${esc(pay.eventType)} · ${esc(pay.date)}</td></tr>
           <tr><td>Phone</td><td>${esc(pay.contact)}</td></tr>
         </table>
         <div class="tip">Open your UPI app / bank app and look for <b>${esc(rupees(pay.amount))}</b> with reference
         <b>${esc(pay.utr)}</b>. Confirm only if you can see it.</div>
         <form method="post"><input type="hidden" name="t" value="${t}"><input type="hidden" name="action" value="confirm">
           <button class="ok">Yes, I received ${esc(rupees(pay.amount))}</button></form>
         <form method="post"><input type="hidden" name="t" value="${t}"><input type="hidden" name="action" value="reject">
           <input name="reason" maxlength="200" placeholder="Reason if not received (optional)">
           <button class="no">Not received — reject</button></form>`
      )
    );
  } catch (err) {
    console.error(err);
    res.status(500).send(page("Error", `<p class="done">Something went wrong. Please try again.</p>`));
  }
});

router.post("/verify/:id", express.urlencoded({ extended: false }), async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    const pay = await payFromLink(req);
    if (!pay) return res.status(403).send(page("Link expired", `<p class="done">This link is invalid or has expired.</p>`));
    if (pay.status !== "Submitted") return res.send(alreadyDone(pay));

    const who = { auth: { email: `${process.env.ADMIN_EMAIL || "admin"} (email link)` } };
    if (req.body.action === "confirm") {
      await confirmPayment(pay, who);
      return res.send(
        page("Confirmed", `<div class="done"><div class="big">Confirmed</div><p><b>${esc(rupees(pay.amount))}</b> from ${esc(pay.name)} is confirmed.</p>
          <p>The customer has been emailed their receipt.</p></div>`)
      );
    }
    if (req.body.action === "reject") {
      await rejectPayment(pay, req.body.reason, who);
      return res.send(
        page("Rejected", `<div class="done"><div class="big">Rejected</div><p>Payment rejected. ${esc(pay.name)} has been emailed to check and pay again.</p></div>`)
      );
    }
    res.status(400).send(page("Error", `<p class="done">Please choose Confirm or Reject.</p>`));
  } catch (err) {
    console.error(err);
    res.status(500).send(page("Error", `<p class="done">Something went wrong. Please try again.</p>`));
  }
});

// ---------- ☀️ Daily summary: one email each morning listing payments still to check ----------
export const sendUpiDigest = async () => {
  try {
    if (new Date().getHours() < 9) return; // after 9 am
    const [sent] = await q("SELECT id FROM notifications WHERE type = 'UpiDigest' AND DATE(created_at) = CURDATE() LIMIT 1");
    if (sent) return; // once a day
    const rows = await q(
      `SELECT p.id, p.amount, p.utr, p.booking_id, b.name FROM payments p JOIN bookings b ON b.id = p.booking_id
       WHERE p.status = 'Submitted' ORDER BY p.submitted_at`
    );
    if (!rows.length) return;
    const total = rows.reduce((n, r) => n + Number(r.amount), 0);
    await notify({
      booking: null,
      recipient: "admin",
      type: "UpiDigest",
      title: `${rows.length} UPI payment(s) to check today`,
      subject: `${rows.length} UPI payment(s) to check – ${rupees(total)}`,
      message: `Hi! These payments are waiting for you to match with your UPI app. Open your UPI app once, then confirm them all in the admin panel (Payments → UPI to Verify) or tap each payment's button in its email.`,
      extraDetails: rows.map((r) => [`#${r.booking_id} ${r.name}`, `${rupees(r.amount)} · UTR ${r.utr}`]),
      buttons: [{ label: "Open UPI to Verify", url: `${SITE_URL()}/admin/payments` }],
    });
  } catch (err) {
    console.error("❌ UPI summary failed:", err.message);
  }
};

export default router;
