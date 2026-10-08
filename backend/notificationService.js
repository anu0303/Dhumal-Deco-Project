import db from "./db.js";
import { sendEmail, ADMIN_EMAIL, prettyDates } from "./mailer.js";
import { bookingParts, findEvent, findDesign, timeLabel } from "../src/data/events.js";
import { advanceAmount } from "../src/data/paymentRules.js";

// Small promise wrapper around db.query
export const q = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.query(sql, params, (err, result) => (err ? reject(err) : resolve(result)));
  });

export const getAmount = (pkg) => {
  const match = String(pkg || "").match(/₹([\d,]+)/);
  return match ? parseInt(match[1].replace(/,/g, "")) : 0;
};

export const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

// "Haldi Ceremony – 2026-12-10 (Golden Kalash & Marigold), Wedding Reception – 2026-12-12"
export const partsText = (b) => {
  const parts = bookingParts(b);
  if (!parts) return null;
  const event = findEvent(b.eventType);
  return parts
    .map((p) => {
      const title = p.designTitle || findDesign(event?.packages.find((x) => x.name === p.name), p.design)?.title;
      return `${p.name} – ${p.date}${p.time ? `, ${timeLabel(p.time)}` : ""}${title ? ` (${title})` : ""}`;
    })
    .join(", ");
};

// Booking summary shown in every email
const bookingDetails = (b, extra = [], recipient = "customer") => {
  const total = getAmount(b.package);
  const paid = Number(b.paidAmount || 0);
  return [
    ["Booking number", `#${b.id}`],
    [recipient === "admin" ? "Customer" : "Name", b.name],
    ["Booked by", b.bookedBy ? `${b.bookedBy} (${b.email})` : null],
    ["Mobile", b.contact ? `+91 ${b.contact}` : null],
    ["Event", b.eventType],
    ["Date", b.lastDate && b.lastDate !== b.date ? `${b.date} to ${b.lastDate}` : `${b.date}${b.eventTime ? `, ${timeLabel(b.eventTime)}` : ""}`],
    ["Functions", partsText(b)],
    ["Venue", b.venue],
    ["Guests", b.guests],
    ["Package", String(b.package || "").split(" - ")[0]],
    ["Design", b.designTitle || null],
    ["Payment", b.paymentMethod === "Cash" ? "Cash (pay Dhumal Decorator)" : "UPI"],
    ["Total", total ? rupees(total) : "Price on quote"],
    ["Paid so far", total ? rupees(paid) : null],
    ["Balance due", total ? rupees(Math.max(0, total - paid)) : null],
    ...extra,
  ];
};

// ✅ Send a notification:
//   1. saved in the notifications table (history page on the website / admin panel)
//   2. emailed — to the customer's email, or to ADMIN_EMAIL for the decorator
// recipient: "customer" | "admin"
export const notify = async ({ booking, recipient, type, title, message, subject, extraDetails = [], buttons = [] }) => {
  const email = recipient === "customer" ? booking?.email : null;

  // Friendly dates in the website notifications too ("2027-02-10" → "Wed, 10 Feb 2027")
  title = prettyDates(title);
  message = prettyDates(message);
  try {
    await q(
      `INSERT INTO notifications (booking_id, recipient, email, type, title, message)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [booking?.id ?? null, recipient, email, type, title, message]
    );
  } catch (err) {
    console.error("❌ Notification insert failed:", err.message);
  }

  // Emails are sent in the background so the website doesn't wait for Gmail
  sendEmail({
    to: recipient === "customer" ? email : ADMIN_EMAIL,
    subject: subject || `${title} – DhumalDeco`,
    title,
    message,
    details: booking ? bookingDetails(booking, extraDetails, recipient) : extraDetails,
    buttons,
    recipient,
  });
};

export const getBooking = async (id) => (await q("SELECT * FROM bookings WHERE id = ?", [id]))[0];

// Amount still to be paid for a booking
export const dueAmount = (b) => Math.max(0, getAmount(b.package) - Number(b.paidAmount || 0));

// Part of the 50% advance still unpaid (big advances are paid in parts because of the UPI limit)
export const advanceDue = (b) => Math.max(0, advanceAmount(getAmount(b.package)) - Number(b.paidAmount || 0));

// ✅ One-time database setup: notifications table + phone column for users
export const initDatabase = async () => {
  try {
    // Main tables — created automatically on a brand-new database (e.g. the live website's)
    await q(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        phone VARCHAR(15) NULL,
        password VARCHAR(255) NOT NULL,
        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await q(`
      CREATE TABLE IF NOT EXISTS bookings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        contact VARCHAR(15) NOT NULL,
        email VARCHAR(255) NOT NULL,
        eventType VARCHAR(50) NOT NULL,
        date VARCHAR(10) NOT NULL,
        venue VARCHAR(200) NOT NULL,
        guests INT NOT NULL,
        package VARCHAR(200) NOT NULL,
        paymentMethod VARCHAR(20) NOT NULL DEFAULT 'UPI',
        paidAmount DECIMAL(10,2) NOT NULL DEFAULT 0,
        paymentStatus VARCHAR(30) NOT NULL DEFAULT 'Pending',
        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_email (email)
      )
    `);
    console.log("✅ Users and bookings tables ready");

    await q(`
      CREATE TABLE IF NOT EXISTS notifications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        booking_id INT NULL,
        recipient ENUM('customer','admin') NOT NULL,
        email VARCHAR(255) NULL,
        type VARCHAR(30) NOT NULL,
        title VARCHAR(150) NOT NULL,
        message VARCHAR(500) NOT NULL,
        is_read TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_recipient_email (recipient, email),
        INDEX idx_booking (booking_id)
      )
    `);
    console.log("✅ Notifications table ready");

    // Every payment (advance, balance, full, cash) is one row here — a booking can have many
    await q(`
      CREATE TABLE IF NOT EXISTS payments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        booking_id INT NOT NULL,
        amount DECIMAL(10,2) NOT NULL,
        type ENUM('full','advance','balance','cash') NOT NULL,
        method ENUM('UPI','Cash') NOT NULL,
        status ENUM('Created','Paid','Failed') NOT NULL DEFAULT 'Created',
        razorpay_order_id VARCHAR(50) NULL,
        razorpay_payment_id VARCHAR(50) NULL,
        upi_id VARCHAR(100) NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        paid_at DATETIME NULL,
        INDEX idx_booking (booking_id),
        UNIQUE KEY uq_order (razorpay_order_id)
      )
    `);
    console.log("✅ Payments table ready");

    // Photos of the decorator's own past work, uploaded from the admin panel ("Our Designs")
    await q(`
      CREATE TABLE IF NOT EXISTS designs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        eventType VARCHAR(50) NOT NULL,
        packageName VARCHAR(100) NULL,
        title VARCHAR(100) NOT NULL,
        file VARCHAR(200) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_event (eventType)
      )
    `);
    console.log("✅ Designs table ready");
  } catch (err) {
    console.error("❌ Could not create notifications table:", err.message);
  }

  // Columns added after the April version (skipped if they already exist)
  const columns = [
    ["users", "phone", "VARCHAR(15) NULL"],
    // accounts made before email codes existed count as confirmed (DEFAULT 1); new signups start at 0
    ["users", "emailVerified", "TINYINT(1) NOT NULL DEFAULT 1"],
    ["bookings", "razorpayPaymentId", "VARCHAR(50) NULL"],
    ["bookings", "upiId", "VARCHAR(100) NULL"],
    ["bookings", "paidAt", "DATETIME NULL"],
    ["bookings", "design", "VARCHAR(100) NULL"],        // theme photo the customer picked
    ["bookings", "customTheme", "TEXT NULL"],            // JSON: description, colours, budget, reference photos
    ["bookings", "quoteStatus", "VARCHAR(20) NULL"],     // custom theme: Requested → Quoted → Accepted / Declined
    ["bookings", "quoteNote", "VARCHAR(500) NULL"],      // decorator's note with the quote
    ["bookings", "customerNote", "VARCHAR(500) NULL"],   // customer's reply to a quote (e.g. changes they'd like)
    ["bookings", "parts", "TEXT NULL"],                  // wedding: JSON list of functions [{ name, price, date, design }]
    ["bookings", "lastDate", "VARCHAR(10) NULL"],        // wedding: date of the last function (balance is due after it)
    ["bookings", "designTitle", "VARCHAR(150) NULL"],    // name of the chosen theme (shown in emails / admin)
    ["bookings", "status", "VARCHAR(20) NOT NULL DEFAULT 'Active'"], // Active | Cancelled (cancelled bookings are kept)
    ["bookings", "cancelledAt", "DATETIME NULL"],
    ["bookings", "cancelReason", "VARCHAR(200) NULL"],
    ["bookings", "eventTime", "VARCHAR(5) NULL"],        // "18:30" — when the event starts (weddings: time of each function is in parts)
    ["bookings", "bookedBy", "VARCHAR(100) NULL"],       // account holder, when they booked for someone else
    ["bookings", "cancelledBy", "VARCHAR(20) NULL"],     // "customer" or "admin"
    ["bookings", "updatedAt", "DATETIME NULL"],          // last time the customer edited the booking
    ["bookings", "source", "VARCHAR(20) NULL"],          // "Phone" / "In person" when Dhumal Decorator added it himself
    ["bookings", "adminNote", "VARCHAR(500) NULL"],      // Dhumal Decorator's own note on a booking he added (not shown to the customer)
    ["bookings", "quoteWaitingSince", "DATETIME NULL"],  // custom theme: when it started waiting for an answer
    ["bookings", "expiryWarned", "TINYINT(1) NOT NULL DEFAULT 0"], // custom theme: "expires in 2 days" reminder sent
    ["payments", "utr", "VARCHAR(30) NULL"],             // UPI QR: 12-digit UPI reference the customer entered
    ["payments", "submitted_at", "DATETIME NULL"],       // UPI QR: when the customer said they paid
    ["payments", "note", "VARCHAR(255) NULL"],           // UPI QR: reason if the decorator rejected it
  ];
  for (const [table, column, type] of columns) {
    try {
      await q(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
      console.log(`✅ Added ${column} column to ${table}`);
    } catch (err) {
      if (err.code !== "ER_DUP_FIELDNAME") {
        console.error(`❌ Could not add ${column} column:`, err.message);
      }
    }
  }

  // UPI QR payments: Created → Submitted (customer entered UTR) → Paid (decorator confirmed) / Rejected
  try {
    await q(`ALTER TABLE payments MODIFY status ENUM('Created','Submitted','Paid','Failed','Rejected') NOT NULL DEFAULT 'Created'`);
  } catch (err) {
    console.error("❌ Could not update payment statuses:", err.message);
  }

  // Passwords are hashed now, so the column must fit a bcrypt hash (60 characters)
  try {
    await q(`ALTER TABLE users MODIFY password VARCHAR(255) NOT NULL`);
  } catch (err) {
    console.error("❌ Could not widen password column:", err.message);
  }

};

// Reminder emails: checked when the server starts and then every hour (started after all tables exist)
export const startReminders = async () => {
  await sendEventReminders();
  setInterval(sendEventReminders, 60 * 60 * 1000);
};

// Timeline entry for automatic emails (booking history)
const systemEvent = (bookingId, action, details) =>
  q("INSERT INTO booking_events (booking_id, action, actor, details) VALUES (?, ?, 'system', ?)", [bookingId, action, details]).catch(() => {});

// ✅ Reminders, each sent once per booking:
//   • "Reminder"   — event in the next 3 days
//   • "BalanceDue" — UPI booking whose (last) event day has come and 50% balance is still unpaid
export const sendEventReminders = async () => {
  try {
    const rows = await q(`
      SELECT b.* FROM bookings b
      WHERE DATEDIFF(b.date, CURDATE()) BETWEEN 0 AND 3
        AND COALESCE(b.status, 'Active') <> 'Cancelled'
        AND (b.quoteStatus IS NULL OR b.quoteStatus = 'Accepted')
        AND NOT EXISTS (
          SELECT 1 FROM notifications n
          WHERE n.booking_id = b.id AND n.type = 'Reminder'
        )
    `);

    for (const b of rows) {
      systemEvent(b.id, "Reminder email sent", "Event is coming up");
      const days = Math.round((new Date(b.date) - new Date(new Date().toDateString())) / 86400000);
      const when = days <= 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
      const amount = rupees(dueAmount(b));

      let payLine = "";
      if (b.paymentMethod === "Cash" && b.paymentStatus !== "Paid") payLine = ` Please keep ${amount} ready to pay in cash at the venue.`;
      else if (b.paymentStatus === "Pending") payLine = " Your 50% advance is still unpaid — please pay it from My Payments to confirm the booking.";
      else if (b.paymentStatus === "Partial" && advanceDue(b) > 0) payLine = ` ${rupees(advanceDue(b))} of your advance is still unpaid — please pay it from My Payments.`;
      else if (b.paymentStatus === "Partial") payLine = ` The remaining ${amount} is to be paid after the event.`;

      await notify({
        booking: b,
        recipient: "customer",
        type: "Reminder",
        title: "Your event is coming up",
        message: `Your ${b.eventType} at ${b.venue} is ${when}${b.eventTime ? ` (${timeLabel(b.eventTime)})` : ""}. Our team will be there to set up the decoration before it starts.${payLine}`,
      });

      await notify({
        booking: b,
        recipient: "admin",
        type: "Reminder",
        title: "Upcoming event",
        message: `${b.name}'s ${b.eventType}${b.design ? ` (${b.designTitle || b.design})` : ""} at ${b.venue} is ${when}${b.eventTime ? ` at ${timeLabel(b.eventTime)}` : ""}. Payment: ${b.paymentStatus}${
          b.paymentStatus !== "Paid" ? ` (${amount} still due)` : ""
        }.`,
      });
    }

    const due = await q(`
      SELECT b.* FROM bookings b
      WHERE b.paymentMethod <> 'Cash' AND b.paymentStatus = 'Partial' AND COALESCE(b.lastDate, b.date) <= CURDATE()
        AND COALESCE(b.status, 'Active') <> 'Cancelled'
        AND NOT EXISTS (
          SELECT 1 FROM notifications n
          WHERE n.booking_id = b.id AND n.type = 'BalanceDue'
        )
    `);

    for (const b of due) {
      if (advanceDue(b) > 0) continue; // advance not complete yet — the event reminder already asked for it
      systemEvent(b.id, "Balance reminder sent", `${rupees(dueAmount(b))} due`);
      await notify({
        booking: b,
        recipient: "customer",
        type: "BalanceDue",
        title: "Balance payment due",
        subject: `Balance of ${rupees(dueAmount(b))} due – ${b.eventType} on ${b.date}`,
        message: `We hope you loved the decoration! The remaining ${rupees(dueAmount(b))} for your ${b.eventType} can now be paid by UPI from My Payments.`,
      });
    }

    // 🙏 Thank-you email the day after the (last) event — sent once, only for the past week's events
    const done = await q(`
      SELECT b.* FROM bookings b
      WHERE DATEDIFF(CURDATE(), COALESCE(b.lastDate, b.date)) BETWEEN 1 AND 7
        AND COALESCE(b.status, 'Active') <> 'Cancelled'
        AND (b.quoteStatus IS NULL OR b.quoteStatus = 'Accepted')
        AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.booking_id = b.id AND n.type = 'ThankYou')
    `);
    for (const b of done) {
      const left = dueAmount(b);
      systemEvent(b.id, "Thank-you email sent", "Asked for feedback");
      await notify({
        booking: b,
        recipient: "customer",
        type: "ThankYou",
        title: "Thank you for celebrating with us!",
        subject: `Thank you from DhumalDeco – ${b.eventType}`,
        message: `Thank you for choosing Dhumal Decorator for your ${b.eventType}! We hope you and your guests loved the decoration. We'd love to hear your feedback — just reply to this email (photos are welcome too).${
          left > 0 ? ` A balance of ${rupees(left)} is still due — you can pay it from My Bookings.` : ""
        }`,
      });
    }

    if (rows.length || due.length || done.length)
      console.log(`🔔 Sent ${rows.length} event reminder(s), ${due.length} balance reminder(s), ${done.length} thank-you email(s)`);
  } catch (err) {
    console.error("❌ Reminder check failed:", err.message);
  }
};
