import express from "express";
import { requireAdmin, createToken } from "../auth.js";
import { q, getBooking, getAmount, rupees, dueAmount, notify } from "../notificationService.js";
import { completePayment } from "../paymentService.js";
import { reloadCatalog, allPackages } from "../catalogService.js";
import { findEvent } from "../../src/data/events.js";
import { logActivity, logEvent } from "../historyService.js";
import { advanceAmount, UPI_LIMIT } from "../../src/data/paymentRules.js";
import { getSettings, setMaxEventsPerDay, bookingsPerDay } from "../settingsService.js";

// ✅ Admin panel API (Dhumal Decorator). Every route here needs the admin login token.
const router = express.Router();
router.use(requireAdmin);

const NOT_CANCELLED = "COALESCE(b.status, 'Active') <> 'Cancelled'";
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const fail = (res, status, error) => res.status(status).json({ error });

// =====================================================================
// DASHBOARD
// =====================================================================
router.get("/dashboard", async (req, res) => {
  try {
    const t = today();
    const month = t.slice(0, 7);
    const [[c], [up], [pend], [upi], [rev], [revAll], [reqs]] = await Promise.all([
      q("SELECT COUNT(*) AS n FROM users WHERE emailVerified = 1"),
      q(`SELECT COUNT(*) AS n FROM bookings b WHERE ${NOT_CANCELLED} AND COALESCE(b.lastDate, b.date) >= ?`, [t]),
      q(`SELECT COUNT(*) AS n FROM bookings b WHERE ${NOT_CANCELLED} AND b.paymentStatus <> 'Paid'
           AND (b.quoteStatus IS NULL OR b.quoteStatus = 'Accepted')`),
      q("SELECT COUNT(*) AS n FROM payments WHERE status = 'Submitted'"),
      q("SELECT COALESCE(SUM(amount),0) AS s FROM payments WHERE status = 'Paid' AND DATE_FORMAT(paid_at, '%Y-%m') = ?", [month]),
      q("SELECT COALESCE(SUM(amount),0) AS s FROM payments WHERE status = 'Paid'"),
      q(`SELECT COUNT(*) AS n FROM bookings b WHERE ${NOT_CANCELLED} AND b.quoteStatus = 'Requested'`),
    ]);
    const upcoming = await q(
      `SELECT b.* FROM bookings b WHERE ${NOT_CANCELLED} AND COALESCE(b.lastDate, b.date) >= ?
       AND (b.quoteStatus IS NULL OR b.quoteStatus = 'Accepted') ORDER BY b.date LIMIT 6`,
      [t]
    );
    const pendingList = await q(
      `SELECT b.* FROM bookings b WHERE ${NOT_CANCELLED} AND b.paymentStatus <> 'Paid'
       AND (b.quoteStatus IS NULL OR b.quoteStatus = 'Accepted') ORDER BY b.date LIMIT 6`
    );
    res.json({
      customers: Number(c.n),
      upcomingBookings: Number(up.n),
      pendingPayments: Number(pend.n),
      upiToVerify: Number(upi.n),
      newRequests: Number(reqs.n),
      revenueThisMonth: Number(rev.s),
      revenueTotal: Number(revAll.s),
      upcoming,
      pendingList: pendingList.map((b) => ({ ...b, due: dueAmount(b) })),
    });
  } catch (err) {
    console.error(err);
    fail(res, 500, "Could not load the dashboard");
  }
});

// =====================================================================
// BOOKINGS (lists used by the Bookings / Custom Requests / Payments pages)
// =====================================================================
router.get("/cash-pending", async (req, res) => {
  try {
    res.json(
      await q(`SELECT b.* FROM bookings b
               WHERE b.paymentMethod = 'Cash' AND b.paymentStatus <> 'Paid' AND ${NOT_CANCELLED}
                 AND (b.quoteStatus IS NULL OR b.quoteStatus = 'Accepted')
               ORDER BY b.date ASC`)
    );
  } catch (err) {
    console.error(err);
    fail(res, 500, "DB error");
  }
});

// 🔒 Private links to the customer's reference photos (each link works for 1 day)
const photoLinks = (b) => {
  try {
    const refs = JSON.parse(b.customTheme || "{}").references || [];
    return refs.map((f) => `/uploads/custom/${f}?t=${encodeURIComponent(createToken({ role: "photo", file: f }, 1))}`);
  } catch {
    return [];
  }
};

router.get("/custom-requests", async (req, res) => {
  try {
    res.json(
      (
        await q(`SELECT b.* FROM bookings b WHERE b.quoteStatus IS NOT NULL AND b.source IS NULL AND ${NOT_CANCELLED}
                 ORDER BY FIELD(b.quoteStatus, 'Requested', 'Quoted', 'Accepted', 'Declined'), b.id DESC`)
      ).map((b) => ({ ...b, photoUrls: photoLinks(b) }))
    );
  } catch (err) {
    console.error(err);
    fail(res, 500, "DB error");
  }
});

// =====================================================================
// CUSTOMERS (registered accounts + their booking totals)
// =====================================================================
router.get("/customers", async (req, res) => {
  try {
    const rows = await q(`
      SELECT u.id, u.name, u.email, u.phone, u.created_at,
        COUNT(b.id) AS bookings,
        SUM(CASE WHEN COALESCE(b.status,'Active') <> 'Cancelled' THEN 1 ELSE 0 END) AS activeBookings,
        COALESCE(SUM(b.paidAmount), 0) AS totalPaid,
        MAX(b.date) AS lastEvent
      FROM users u LEFT JOIN bookings b ON b.email = u.email
      WHERE u.emailVerified = 1 -- only accounts that confirmed their email
      GROUP BY u.id ORDER BY u.id DESC`);
    res.json(rows);
  } catch (err) {
    console.error(err);
    fail(res, 500, "Could not load customers");
  }
});

// =====================================================================
// EVENTS & PACKAGES (prices the customers see)
// =====================================================================
const cleanPackage = (body) => ({
  eventType: findEvent(body.eventType)?.name,
  name: String(body.name || "").trim().slice(0, 100),
  price: Math.round(Number(body.price)),
  description: String(body.description || "").trim().slice(0, 255),
  active: body.active === false || body.active === 0 ? 0 : 1,
});

const packageError = (p) => {
  if (!p.eventType) return "Choose the event";
  if (p.name.length < 3) return "Enter the package name";
  if (!(p.price >= 1000) || p.price > 10000000) return "Enter a price of at least ₹1,000";
  return null;
};

router.get("/packages", async (req, res) => {
  try {
    res.json(await allPackages());
  } catch (err) {
    console.error(err);
    fail(res, 500, "Could not load packages");
  }
});

router.post("/packages", async (req, res) => {
  const p = cleanPackage(req.body);
  const error = packageError(p);
  if (error) return fail(res, 400, error);
  try {
    const [{ m }] = await q("SELECT COALESCE(MAX(sortOrder), -1) AS m FROM packages WHERE eventType = ?", [p.eventType]);
    const r = await q("INSERT INTO packages (eventType, name, price, description, active, sortOrder) VALUES (?, ?, ?, ?, ?, ?)", [
      p.eventType,
      p.name,
      p.price,
      p.description,
      p.active,
      Number(m) + 1,
    ]);
    await reloadCatalog();
    logActivity(req, "Added package", "package", r.insertId, `${p.eventType} · ${p.name} · ₹${p.price.toLocaleString("en-IN")}`);
    res.json({ id: r.insertId, message: "Package added" });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") return fail(res, 409, "This event already has a package with that name");
    console.error(err);
    fail(res, 500, "Could not add the package");
  }
});

router.put("/packages/:id", async (req, res) => {
  try {
    const [old] = await q("SELECT * FROM packages WHERE id = ?", [req.params.id]);
    if (!old) return fail(res, 404, "Package not found");
    const p = cleanPackage({ ...old, ...req.body, eventType: old.eventType });
    const error = packageError(p);
    if (error) return fail(res, 400, error);

    await q("UPDATE packages SET name = ?, price = ?, description = ?, active = ?, designKey = COALESCE(designKey, ?) WHERE id = ?", [
      p.name,
      p.price,
      p.description,
      p.active,
      old.name,
      old.id,
    ]);
    // Renamed → keep the decorator's uploaded photos linked to it
    if (p.name !== old.name) {
      await q("UPDATE designs SET packageName = ? WHERE eventType = ? AND packageName = ?", [p.name, old.eventType, old.name]);
    }
    await reloadCatalog();
    const changes = [
      p.name !== old.name && `name "${old.name}" → "${p.name}"`,
      p.price !== Number(old.price) && `price ₹${Number(old.price).toLocaleString("en-IN")} → ₹${p.price.toLocaleString("en-IN")}`,
      p.description !== (old.description || "") && "description changed",
      p.active !== Number(old.active) && (p.active ? "shown on website" : "hidden from website"),
    ].filter(Boolean);
    if (changes.length) logActivity(req, "Edited package", "package", old.id, `${old.eventType} · ${old.name}: ${changes.join(", ")}`);
    res.json({ message: "Package updated" });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") return fail(res, 409, "This event already has a package with that name");
    console.error(err);
    fail(res, 500, "Could not update the package");
  }
});

// Packages are hidden, not deleted, so old bookings keep making sense
router.delete("/packages/:id", async (req, res) => {
  try {
    await q("UPDATE packages SET active = 0 WHERE id = ?", [req.params.id]);
    await reloadCatalog();
    logActivity(req, "Hid package", "package", req.params.id);
    res.json({ message: "Package hidden from the website" });
  } catch (err) {
    console.error(err);
    fail(res, 500, "Could not hide the package");
  }
});

// =====================================================================
// PAYMENTS
// =====================================================================
router.get("/payments", async (req, res) => {
  try {
    const rows = await q(`
      SELECT p.*, b.name, b.contact, b.email, b.eventType, b.date, b.package, b.paymentMethod AS bookingMethod
      FROM payments p JOIN bookings b ON b.id = p.booking_id
      WHERE p.status IN ('Paid', 'Submitted', 'Rejected')
      ORDER BY COALESCE(p.paid_at, p.submitted_at, p.created_at) DESC`);
    res.json(rows);
  } catch (err) {
    console.error(err);
    fail(res, 500, "Could not load payments");
  }
});

// Record money received in hand (cash) or straight into the UPI account — full or part
router.post("/payments", async (req, res) => {
  const method = req.body.method === "UPI" ? "UPI" : "Cash";
  const amount = Math.round(Number(req.body.amount));
  const reference = String(req.body.reference || "").trim().slice(0, 30) || null;
  try {
    const booking = await getBooking(req.body.bookingId);
    if (!booking) return fail(res, 404, "Booking not found");
    if (booking.status === "Cancelled") return fail(res, 400, "This booking is cancelled");
    if (booking.quoteStatus && booking.quoteStatus !== "Accepted") return fail(res, 400, "The customer hasn't accepted the quote yet");

    const due = dueAmount(booking);
    if (!(amount > 0)) return fail(res, 400, "Enter the amount received");
    if (amount > due) return fail(res, 400, `Only ${rupees(due)} is due on this booking`);
    if (method === "UPI" && amount > UPI_LIMIT) return fail(res, 400, `One UPI payment can be at most ${rupees(UPI_LIMIT)}`);
    if (method === "UPI") {
      if (!/^\d{12}$/.test(reference || "")) return fail(res, 400, "Enter the 12-digit UPI reference number (UTR) from your UPI app");
      const [used] = await q("SELECT id FROM payments WHERE utr = ? AND status IN ('Submitted','Paid')", [reference]);
      if (used) return fail(res, 409, "This UPI reference number is already recorded for another payment");
    }
    if (req.body.confirmed !== true) return fail(res, 400, "Please confirm that you have received this money");

    const paid = Number(booking.paidAmount || 0);
    const total = getAmount(booking.package);
    const type = method === "Cash" ? "cash" : paid === 0 && amount === total ? "full" : paid < advanceAmount(total) ? "advance" : "balance";

    const r = await q(
      "INSERT INTO payments (booking_id, amount, type, method, status, utr, note) VALUES (?, ?, ?, ?, 'Created', ?, ?)",
      [booking.id, amount, type, method, method === "UPI" ? reference : null, method === "Cash" ? reference : null]
    );
    const [pay] = await q("SELECT * FROM payments WHERE id = ?", [r.insertId]);
    const result = await completePayment(pay, { utr: method === "UPI" ? reference : null, actor: "admin", how: "recorded by Dhumal Decorator" });
    logActivity(req, `Recorded ${method === "UPI" ? "UPI" : "cash"} payment`, "booking", booking.id, `${rupees(amount)} from ${booking.name}${reference ? ` · ${reference}` : ""}`);
    res.json({ message: "Payment recorded", ...result });
  } catch (err) {
    console.error(err);
    fail(res, 500, "Could not record the payment");
  }
});

// =====================================================================
// INVENTORY: items (reusable / consumable), staff and vehicles.
// Each one can be ASSIGNED to real bookings on a date → the admin is warned about double-booking.
// =====================================================================
export const initInventory = async () => {
  await q(`CREATE TABLE IF NOT EXISTS inventory_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    category ENUM('reusable','consumable') NOT NULL,
    name VARCHAR(100) NOT NULL,
    total INT NOT NULL DEFAULT 0,
    available INT NOT NULL DEFAULT 0,
    unit VARCHAR(20) NOT NULL DEFAULT 'pcs',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);
  await q(`CREATE TABLE IF NOT EXISTS staff (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    role VARCHAR(60) NOT NULL,
    daily_rate INT NOT NULL DEFAULT 0,
    phone VARCHAR(15) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);
  await q(`CREATE TABLE IF NOT EXISTS vehicles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    vendor VARCHAR(100) NOT NULL,
    cost_per_day INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);
  await q(`CREATE TABLE IF NOT EXISTS assignments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    kind ENUM('item','staff','vehicle') NOT NULL,
    resource_id INT NOT NULL,
    booking_id INT NOT NULL,
    date VARCHAR(10) NOT NULL,
    qty INT NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_resource (kind, resource_id),
    INDEX idx_date (date)
  )`);
  console.log("✅ Inventory tables ready");
};

const int = (v) => Math.round(Number(v));
const text = (v, max = 100) => String(v || "").trim().slice(0, max);

const KINDS = {
  items: {
    table: "inventory_items",
    kind: "item",
    clean: (b) => {
      const total = int(b.total);
      return {
        category: b.category === "consumable" ? "consumable" : "reusable",
        name: text(b.name),
        total,
        // reusable: everything is owned (use per date comes from assignments); consumable: stock left
        available: b.category === "consumable" ? int(b.available) : total,
        unit: text(b.unit, 20) || "pcs",
      };
    },
    check: (x) =>
      x.name.length < 2 ? "Enter the item name"
      : !(x.total > 0) ? "Total quantity must be more than 0"
      : !(x.available >= 0) ? "Quantity left can't be negative"
      : x.available > x.total ? "Quantity left can't be more than the total"
      : null,
  },
  staff: {
    table: "staff",
    kind: "staff",
    clean: (b) => ({ name: text(b.name), role: text(b.role, 60), daily_rate: int(b.daily_rate), phone: text(b.phone, 15) || null }),
    check: (x) =>
      x.name.length < 2 ? "Enter the name"
      : x.role.length < 2 ? "Enter the role"
      : !(x.daily_rate >= 0) ? "Enter the daily rate"
      : x.phone && !/^[6-9]\d{9}$/.test(x.phone) ? "Enter a valid 10-digit mobile number"
      : null,
  },
  vehicles: {
    table: "vehicles",
    kind: "vehicle",
    clean: (b) => ({ name: text(b.name), vendor: text(b.vendor), cost_per_day: int(b.cost_per_day) }),
    check: (x) =>
      x.name.length < 2 ? "Enter the vehicle name"
      : x.vendor.length < 2 ? "Enter the vendor / owner"
      : !(x.cost_per_day >= 0) ? "Enter the cost per day"
      : null,
  },
};

// Every resource with its assignments (upcoming and past), booking details included
router.get("/inventory/:kind", async (req, res) => {
  const k = KINDS[req.params.kind];
  if (!k) return fail(res, 404, "Unknown inventory type");
  try {
    const rows = await q(`SELECT * FROM ${k.table} ORDER BY id DESC`);
    const asg = await q(
      `SELECT a.*, b.name AS bookingName, b.eventType, b.venue, b.status AS bookingStatus
       FROM assignments a JOIN bookings b ON b.id = a.booking_id
       WHERE a.kind = ? ORDER BY a.date`,
      [k.kind]
    );
    res.json(rows.map((r) => ({ ...r, assignments: asg.filter((a) => a.resource_id === r.id) })));
  } catch (err) {
    console.error(err);
    fail(res, 500, "Could not load inventory");
  }
});

const saveResource = (isNew) => async (req, res) => {
  const k = KINDS[req.params.kind];
  if (!k) return fail(res, 404, "Unknown inventory type");
  const x = k.clean(req.body);
  const error = k.check(x);
  if (error) return fail(res, 400, error);
  try {
    const cols = Object.keys(x);
    if (isNew) {
      const r = await q(`INSERT INTO ${k.table} (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`, Object.values(x));
      logActivity(req, `Added ${k.kind === "item" ? "inventory item" : k.kind}`, k.kind, r.insertId, x.name);
      return res.json({ id: r.insertId, message: "Saved" });
    }
    await q(`UPDATE ${k.table} SET ${cols.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`, [...Object.values(x), req.params.id]);
    logActivity(req, `Edited ${k.kind === "item" ? "inventory item" : k.kind}`, k.kind, req.params.id, x.name);
    res.json({ message: "Saved" });
  } catch (err) {
    console.error(err);
    fail(res, 500, "Could not save");
  }
};

router.post("/inventory/:kind", saveResource(true));
router.put("/inventory/:kind/:id", saveResource(false));

router.delete("/inventory/:kind/:id", async (req, res) => {
  const k = KINDS[req.params.kind];
  if (!k) return fail(res, 404, "Unknown inventory type");
  try {
    await q("DELETE FROM assignments WHERE kind = ? AND resource_id = ?", [k.kind, req.params.id]);
    const [gone] = await q(`SELECT name FROM ${k.table} WHERE id = ?`, [req.params.id]);
    await q(`DELETE FROM ${k.table} WHERE id = ?`, [req.params.id]);
    logActivity(req, `Deleted ${k.kind === "item" ? "inventory item" : k.kind}`, k.kind, req.params.id, gone?.name);
    res.json({ message: "Deleted" });
  } catch (err) {
    console.error(err);
    fail(res, 500, "Could not delete");
  }
});

// Assign staff / a vehicle / items to a booking on a date (warns about double-booking)
router.post("/assignments", async (req, res) => {
  const k = Object.values(KINDS).find((x) => x.kind === req.body.kind);
  const resourceId = int(req.body.resource_id);
  const date = String(req.body.date || "");
  const qty = k?.kind === "item" ? int(req.body.qty) : 1;
  try {
    if (!k) return fail(res, 400, "Unknown type");
    const [resource] = await q(`SELECT * FROM ${k.table} WHERE id = ?`, [resourceId]);
    if (!resource) return fail(res, 404, "Not found");
    const booking = await getBooking(req.body.booking_id);
    if (!booking) return fail(res, 400, "Choose a booking");
    if (booking.status === "Cancelled") return fail(res, 400, "That booking is cancelled");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail(res, 400, "Choose the date");
    if (!(qty > 0)) return fail(res, 400, "Enter the quantity");

    if (!req.body.force) {
      if (k.kind === "item") {
        const [{ used }] = await q(
          "SELECT COALESCE(SUM(qty),0) AS used FROM assignments WHERE kind = 'item' AND resource_id = ? AND date = ?",
          [resourceId, date]
        );
        const free = resource.total - Number(used);
        if (qty > free) {
          return fail(res, 409, `Only ${free} ${resource.unit} of ${resource.name} are free on ${date} (${used} already assigned).`);
        }
      } else {
        const [other] = await q(
          "SELECT booking_id FROM assignments WHERE kind = ? AND resource_id = ? AND date = ? AND booking_id <> ?",
          [k.kind, resourceId, date, booking.id]
        );
        if (other) return fail(res, 409, `${resource.name} is already assigned to booking #${other.booking_id} on ${date}.`);
      }
    }

    const r = await q("INSERT INTO assignments (kind, resource_id, booking_id, date, qty) VALUES (?, ?, ?, ?, ?)", [
      k.kind,
      resourceId,
      booking.id,
      date,
      qty,
    ]);
    logEvent(booking.id, `${resource.name} assigned`, "admin", `${k.kind === "item" ? `${qty} ${resource.unit} · ` : ""}${date}`);
    logActivity(req, `Assigned ${k.kind === "item" ? "item" : k.kind}`, "booking", booking.id, `${resource.name}${k.kind === "item" ? ` × ${qty}` : ""} on ${date}${req.body.force ? " (despite clash warning)" : ""}`);
    res.json({ id: r.insertId, message: "Assigned" });
  } catch (err) {
    console.error(err);
    fail(res, 500, "Could not assign");
  }
});

router.delete("/assignments/:id", async (req, res) => {
  try {
    const [a] = await q("SELECT * FROM assignments WHERE id = ?", [req.params.id]);
    await q("DELETE FROM assignments WHERE id = ?", [req.params.id]);
    if (a) logActivity(req, "Removed assignment", "booking", a.booking_id, `${a.kind} #${a.resource_id} on ${a.date}`);
    res.json({ message: "Removed" });
  } catch (err) {
    console.error(err);
    fail(res, 500, "Could not remove");
  }
});

// =====================================================================
// ACTIVITY LOG — every admin action, newest first
// =====================================================================
// ---------- 📅 CALENDAR: every event of a month, one entry per function / day ----------
// GET /api/admin/calendar?month=2026-11
router.get("/calendar", async (req, res) => {
  const month = /^\d{4}-\d{2}$/.test(String(req.query.month || "")) ? req.query.month : new Date().toISOString().slice(0, 7);
  const first = `${month}-01`;
  const last = `${month}-31`; // dates are text "YYYY-MM-DD", so "-31" safely covers every month
  try {
    const bookings = await q(
      `SELECT * FROM bookings
       WHERE COALESCE(status, 'Active') <> 'Cancelled' AND COALESCE(quoteStatus, '') <> 'Declined'
         AND date <= ? AND COALESCE(lastDate, date) >= ?`,
      [last, first]
    );
    const ids = bookings.map((b) => b.id);
    // Staff, vehicles and items assigned to these bookings (with their names)
    const assigned = ids.length
      ? await q(
          `SELECT a.booking_id, a.date, a.kind, a.qty,
                  COALESCE(s.name, v.name, i.name) AS name, s.role, i.unit
           FROM assignments a
           LEFT JOIN staff s ON a.kind = 'staff' AND s.id = a.resource_id
           LEFT JOIN vehicles v ON a.kind = 'vehicle' AND v.id = a.resource_id
           LEFT JOIN inventory_items i ON a.kind = 'item' AND i.id = a.resource_id
           WHERE a.booking_id IN (?)`,
          [ids]
        )
      : [];

    const events = [];
    for (const b of bookings) {
      let parts = null;
      try {
        parts = b.parts ? JSON.parse(b.parts) : null;
      } catch {
        parts = null;
      }
      const days = Array.isArray(parts) && parts.length
        ? parts.map((p) => ({ date: p.date, time: p.time || null, title: p.name, design: p.designTitle || null }))
        : [{ date: b.date, time: b.eventTime || null, title: String(b.package || "").split(" - ")[0], design: b.designTitle || null }];
      for (const d of days) {
        if (d.date < first || d.date > last) continue;
        events.push({
          ...d,
          bookingId: b.id,
          eventType: b.eventType,
          name: b.name,
          contact: b.contact,
          venue: b.venue,
          guests: b.guests,
          paymentMethod: b.paymentMethod,
          paymentStatus: b.paymentStatus,
          paid: Number(b.paidAmount || 0),
          total: getAmount(b.package),
          custom: !!b.quoteStatus,
          quoteStatus: b.quoteStatus,
          assigned: assigned
            .filter((a) => a.booking_id === b.id && a.date === d.date)
            .map((a) => ({ kind: a.kind, name: a.name, qty: a.qty, unit: a.unit, role: a.role })),
        });
      }
    }
    events.sort((x, y) => `${x.date} ${x.time || "99"}`.localeCompare(`${y.date} ${y.time || "99"}`));
    res.json({ month, maxPerDay: getSettings().maxEventsPerDay, events });
  } catch (err) {
    console.error(err);
    fail(res, 500, "Could not load the calendar");
  }
});

// ---------- Settings: how many events per day ----------
router.get("/settings", async (req, res) => {
  try {
    const perDay = await bookingsPerDay();
    const busiest = Object.entries(perDay).sort((a, b) => b[1] - a[1])[0];
    res.json({ ...getSettings(), busiestDay: busiest ? { date: busiest[0], bookings: busiest[1] } : null });
  } catch (err) {
    console.error(err);
    fail(res, 500, "Could not load settings");
  }
});

router.put("/settings", async (req, res) => {
  const n = Math.round(Number(req.body.maxEventsPerDay));
  if (!(n >= 1 && n <= 50)) return fail(res, 400, "Enter a number from 1 to 50");
  try {
    const old = getSettings().maxEventsPerDay;
    await setMaxEventsPerDay(n);
    logActivity(req, "Changed events per day", "settings", null, `${old} → ${n}`);
    res.json({ message: "Saved", ...getSettings() });
  } catch (err) {
    console.error(err);
    fail(res, 500, "Could not save");
  }
});

router.get("/activity", async (req, res) => {
  try {
    res.json(await q("SELECT * FROM activity_log ORDER BY created_at DESC, id DESC LIMIT 500"));
  } catch (err) {
    console.error(err);
    fail(res, 500, "Could not load the activity log");
  }
});

export default router;
