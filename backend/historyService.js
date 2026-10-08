import { q } from "./notificationService.js";

// ✅ History (nothing is overwritten or lost):
//   • booking_events — step-by-step timeline of every booking (shown to the customer and the admin)
//   • activity_log   — every action the admin takes in the admin panel (who, what, when)

export const initHistory = async () => {
  await q(`CREATE TABLE IF NOT EXISTS booking_events (
    id INT AUTO_INCREMENT PRIMARY KEY,
    booking_id INT NOT NULL,
    action VARCHAR(40) NOT NULL,
    actor ENUM('customer','admin','system') NOT NULL DEFAULT 'system',
    details VARCHAR(255) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_booking (booking_id)
  )`);
  await q(`CREATE TABLE IF NOT EXISTS activity_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    admin_email VARCHAR(255) NULL,
    action VARCHAR(60) NOT NULL,
    target_type VARCHAR(30) NULL,
    target_id INT NULL,
    details VARCHAR(255) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_created (created_at)
  )`);

  // Bookings made before history existed: rebuild their timeline from what the database already knows
  const [{ n }] = await q("SELECT COUNT(*) AS n FROM booking_events");
  if (Number(n) === 0) {
    const bookings = await q("SELECT * FROM bookings");
    for (const b of bookings) {
      await q("INSERT INTO booking_events (booking_id, action, actor, details, created_at) VALUES (?, ?, 'customer', ?, ?)", [
        b.id,
        b.quoteStatus ? "Custom theme requested" : "Booked",
        `${b.package} · pay by ${b.paymentMethod}`,
        b.created_at || new Date(),
      ]);
      const pays = await q("SELECT * FROM payments WHERE booking_id = ? AND status = 'Paid'", [b.id]);
      for (const p of pays) {
        await q("INSERT INTO booking_events (booking_id, action, actor, details, created_at) VALUES (?, 'Payment received', ?, ?, ?)", [
          b.id,
          p.method === "Cash" ? "admin" : "customer",
          `₹${Number(p.amount).toLocaleString("en-IN")} (${p.type}) by ${p.method}`,
          p.paid_at || new Date(),
        ]);
      }
      if (b.status === "Cancelled") {
        await q("INSERT INTO booking_events (booking_id, action, actor, details, created_at) VALUES (?, 'Cancelled', 'admin', ?, ?)", [
          b.id,
          b.cancelReason || null,
          b.cancelledAt || new Date(),
        ]);
      }
    }
    if (bookings.length) console.log(`✅ Rebuilt history for ${bookings.length} existing booking(s)`);
  }
  console.log("✅ History tables ready");
};

// Add one step to a booking's timeline (never breaks the main action if it fails)
export const logEvent = (bookingId, action, actor = "system", details = null) =>
  q("INSERT INTO booking_events (booking_id, action, actor, details) VALUES (?, ?, ?, ?)", [
    bookingId,
    action,
    actor,
    details ? String(details).slice(0, 255) : null,
  ]).catch((err) => console.error("❌ History not saved:", err.message));

// Record an admin action (req.auth.email = the admin who did it)
export const logActivity = (req, action, targetType = null, targetId = null, details = null) =>
  q("INSERT INTO activity_log (admin_email, action, target_type, target_id, details) VALUES (?, ?, ?, ?, ?)", [
    req?.auth?.email || null,
    action,
    targetType,
    targetId || null,
    details ? String(details).slice(0, 255) : null,
  ]).catch((err) => console.error("❌ Activity not saved:", err.message));

export const bookingHistory = (bookingId) =>
  q("SELECT id, action, actor, details, created_at FROM booking_events WHERE booking_id = ? ORDER BY created_at, id", [bookingId]);
