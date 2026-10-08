import express from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import db from "../db.js";
import { requireCustomer, requireAdmin, optionalAuth, canSeeBooking } from "../auth.js";
import { UPLOADS_DIR } from "../uploadsDir.js";
import { notify, getAmount, rupees, getBooking, dueAmount, q } from "../notificationService.js";
import { findEvent, findPackage, packageLabel, findDesign, customPackageLabel, partsLabel, isValidTime, timeLabel } from "../../src/data/events.js";
import { logEvent, logActivity, bookingHistory } from "../historyService.js";
import { advanceAmount, upiPartsFor, UPI_LIMIT, QUOTE_REPLY_DAYS } from "../../src/data/paymentRules.js";
import { fullDates, firstFullDate, getSettings } from "../settingsService.js";

// "2026-12-20" -> "20 Dec 2026" (for messages)
const niceDay = (d) => new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const MAX_WEDDING_SPAN_DAYS = 30;
const CHANGE_DAYS = 2; // customers can edit or cancel a booking themselves within 2 days of booking
const NAME_RE = /^[a-zA-Z][a-zA-Z .'-]{1,59}$/;
const cleanName = (v) => String(v || "").replace(/\s+/g, " ").trim(); // all functions of one wedding booking within 30 days

// Chosen theme → its name. Only themes of the chosen package are allowed
// (built-in ones from events.js or ones the decorator uploaded for that package).
// Returns null = no design chosen, undefined = not a valid design.
const resolveDesign = async (event, pkg, file) => {
  if (!file) return null;
  if (String(file).startsWith("uploads/designs/")) {
    const [row] = await q("SELECT title FROM designs WHERE file = ? AND eventType = ? AND packageName = ?", [
      file,
      event.name,
      pkg.name,
    ]);
    return row ? row.title : undefined;
  }
  return findDesign(pkg, file)?.title;
};

const router = express.Router();

// Wedding functions saved on a booking (null for a single package)
const bookingPartsOf = (b) => {
  try {
    const parts = typeof b.parts === "string" ? JSON.parse(b.parts) : b.parts;
    return Array.isArray(parts) && parts.length ? parts : null;
  } catch {
    return null;
  }
};

// Custom theme reference photos → backend/uploads/custom (max 3 images, 5 MB each)
const customDir = path.join(UPLOADS_DIR, "custom");
fs.mkdirSync(customDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: customDir,
    filename: (req, file, cb) =>
      cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 3 },
  fileFilter: (req, file, cb) =>
    /^image\/(jpeg|png|webp)$/.test(file.mimetype) ? cb(null, true) : cb(new Error("Only JPG, PNG or WEBP photos are allowed")),
});

// Accepts JSON (normal booking) or multipart form (custom theme with photos)
const referencePhotos = (req, res, next) =>
  upload.array("references", 3)(req, res, (err) => {
    if (err) {
      const message = err.code === "LIMIT_FILE_SIZE" ? "Each photo must be under 5 MB"
        : err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE" ? "You can upload up to 3 photos"
        : err.message;
      return res.status(400).json({ message });
    }
    next();
  });

// ✅ Fully booked dates (public) — the calendar crosses them out.
// ?exclude=<bookingId> when editing a booking (its own dates don't count against it)
router.get("/availability", optionalAuth, async (req, res) => {
  try {
    const exclude = Number(req.query.exclude) || null;
    res.json({ maxPerDay: getSettings().maxEventsPerDay, full: await fullDates(exclude) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load availability" });
  }
});

// CREATE BOOKING
router.post("/", requireCustomer, referencePhotos, async (req, res) => {
  const removeUploads = () => (req.files || []).forEach((f) => fs.unlink(f.path, () => {}));
  const fail = (status, message) => {
    removeUploads();
    return res.status(status).json({ message });
  };

  const {
    contact,
    eventType,
    date,
    venue,
    guests,
    package: pkg,
    design,
    paymentMethod,
  } = req.body;
  const email = req.auth.email; // the logged-in customer (never trust an email typed in the form)
  const [account] = await q("SELECT name FROM users WHERE email = ?", [email]);
  if (!account) return fail(401, "Please log in again");
  // Contact person for the event: the customer, or someone they book for (e.g. a parent's anniversary)
  const name = cleanName(req.body.name) || account.name;
  if (!NAME_RE.test(name)) return fail(400, "Please enter a valid name (letters only)");
  const bookedBy = name.toLowerCase() === String(account.name).toLowerCase() ? null : account.name;
  const isCustom = req.body.custom === true || req.body.custom === "true";
  const event = findEvent(eventType);
  // Wedding: one or more functions (haldi, engagement, …), each with its own date and design
  const multi = !!event?.multi && !isCustom;

  if (!name || !contact || !eventType || !venue || !guests || !email || (!multi && !date) || (!isCustom && !multi && !pkg)) {
    return fail(400, "Please fill all fields");
  }

  // ✅ Server-side checks (the browser can't be trusted for prices or dates)
  if (!event) return fail(400, "Please choose a valid event type");
  const today = new Date().toISOString().split("T")[0];
  const validDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "") && d > today;

  let parts = null;
  if (multi) {
    const wanted = Array.isArray(req.body.parts) ? req.body.parts : [];
    if (!wanted.length) return fail(400, `Please choose at least one ${event.name.toLowerCase()} function`);
    const groups = new Set();
    parts = [];
    for (const w of wanted) {
      const p = event.packages.find((x) => x.name === w?.name);
      if (!p) return fail(400, "Please choose valid functions");
      if (parts.some((x) => x.name === p.name)) return fail(400, `${p.name} is selected twice`);
      if (p.group) {
        if (groups.has(p.group)) return fail(400, `Please choose only one ${p.group} type`);
        groups.add(p.group);
      }
      if (!validDate(w.date)) return fail(400, `Please choose a future date for ${p.name}`);
      if (!isValidTime(w.time)) return fail(400, `Please choose the time for ${p.name}`);
      const designTitle = await resolveDesign(event, p, w.design);
      if (designTitle === undefined) return fail(400, `Please choose a valid design for ${p.name}`);
      parts.push({ name: p.name, price: p.price, date: w.date, time: w.time, design: w.design || null, designTitle });
    }
    parts.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
    const span = (new Date(parts.at(-1).date) - new Date(parts[0].date)) / 86400000;
    if (span > MAX_WEDDING_SPAN_DAYS) return fail(400, `All functions must be within ${MAX_WEDDING_SPAN_DAYS} days of each other`);
  }

  const chosen = isCustom || multi ? null : findPackage(eventType, pkg);
  if (!isCustom && !multi && !chosen) return fail(400, "Please choose a valid package for this event");
  const designTitle = chosen ? await resolveDesign(event, chosen, design) : null;
  if (designTitle === undefined) return fail(400, "Please choose a valid design for this package");

  let customTheme = null;
  if (isCustom) {
    const description = String(req.body.themeDescription || "").trim();
    if (description.length < 20) return fail(400, "Please describe your theme in at least 20 characters");
    customTheme = JSON.stringify({
      description: description.slice(0, 1000),
      colours: String(req.body.themeColours || "").trim().slice(0, 100),
      budget: Number(req.body.themeBudget) > 0 ? Number(req.body.themeBudget) : null,
      references: (req.files || []).map((f) => f.filename),
    });
  }

  if (!/^[6-9]\d{9}$/.test(contact)) return fail(400, "Please enter a valid 10-digit mobile number");
  if (!multi && !validDate(date)) return fail(400, "Please choose a future date");
  const eventTime = multi ? parts[0].time : String(req.body.time || "");
  if (!isValidTime(eventTime)) return fail(400, "Please choose the event time");
  if (!(Number(guests) > 0)) return fail(400, "Please enter the number of guests");

  // 📅 Dhumal Decorator can only do a few events per day
  const wantedDays = multi ? parts.map((p) => p.date) : [date];
  const clash = await firstFullDate(wantedDays);
  if (clash) return fail(409, `Sorry, ${niceDay(clash)} is fully booked. Please choose another date.`);

  // Client accepts only two payment methods: UPI (online) or Cash (at the venue)
  const method = paymentMethod === "Cash" ? "Cash" : "UPI";
  const label = isCustom ? customPackageLabel(null) : multi ? partsLabel(event, parts) : packageLabel(chosen);
  const firstDate = multi ? parts[0].date : date;
  const lastDate = multi ? parts.at(-1).date : null;

  try {
    const result = await q(
      `INSERT INTO bookings
       (name, contact, eventType, date, eventTime, lastDate, venue, guests, package, parts, design, designTitle, customTheme, quoteStatus,
        paymentMethod, paidAmount, paymentStatus, email, bookedBy, quoteWaitingSince)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'Pending', ?, ?, ${isCustom ? "NOW()" : "NULL"})`,
      [name, contact, event.name, firstDate, eventTime, lastDate, venue, Number(guests), label, parts ? JSON.stringify(parts) : null,
       designTitle ? design : null, designTitle || null, customTheme, isCustom ? "Requested" : null, method, email, bookedBy]
    );
    const bookingId = result.insertId;
    logEvent(bookingId, isCustom ? "Custom theme requested" : "Booked", "customer", `${label} · pay by ${method}`);

    // Older accounts were created without a phone number — save it now
    if (!bookedBy) q("UPDATE users SET phone = ? WHERE email = ? AND (phone IS NULL OR phone = '')", [contact, email]).catch(() => {});

    // 🔔 Confirmation email to customer + new booking alert to decorator
    const booking = await getBooking(bookingId);
    const total = getAmount(label);
    const amount = rupees(total);
    const theme = designTitle ? ` (${designTitle} design)` : "";
    // "Haldi Ceremony on 2026-12-10 and Wedding Reception on 2026-12-12" / "1st Birthday (Pink design) on 2026-12-10"
    const what = multi
      ? parts.map((p) => `${p.name} on ${p.date} at ${timeLabel(p.time)}`).join(", ").replace(/, ([^,]*)$/, " and $1")
      : `${chosen?.name}${theme} on ${date} at ${timeLabel(eventTime)}`;
    const advance = advanceAmount(total);
    const advanceNote =
      upiPartsFor(advance) > 1 ? ` UPI allows ${rupees(UPI_LIMIT)} per payment, so the advance is paid in ${upiPartsFor(advance)} parts.` : "";

    let customerMsg;
    if (isCustom) {
      customerMsg = `Thank you ${String(account.name).split(" ")[0]}! We received your custom ${event.name} theme request for ${date}. Dhumal Decorator will review it and send you a price quote within ${QUOTE_REPLY_DAYS} days — you'll get an email when it's ready.`;
    } else if (method === "Cash") {
      customerMsg = `Thank you ${String(account.name).split(" ")[0]}! ${bookedBy ? `Booked for ${name}: ` : ""}Your ${what} ${multi ? "are" : "is"} booked. Please pay ${amount} in cash to Dhumal Decorator — nothing to pay online.`;
    } else if (total <= UPI_LIMIT) {
      customerMsg = `Thank you ${String(account.name).split(" ")[0]}! ${bookedBy ? `Booked for ${name}: ` : ""}Your ${what} ${multi ? "are" : "is"} booked. Pay the full amount (${amount}) or a 50% advance (${rupees(advance)}) by UPI to confirm it. If you pay the advance, the rest is paid after the event.`;
    } else {
      customerMsg = `Thank you ${String(account.name).split(" ")[0]}! ${bookedBy ? `Booked for ${name}: ` : ""}Your ${what} ${multi ? "are" : "is"} booked. Pay the 50% advance (${rupees(advance)}) by UPI to confirm it.${advanceNote} The rest is paid after the event.`;
    }

    const site = String(process.env.SITE_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/$/, "");
    await notify({
      booking,
      recipient: "customer",
      buttons: !isCustom && method === "UPI" ? [{ label: "Pay now", url: `${site}/checkout/${bookingId}` }] : [],
      type: isCustom ? "Quote" : "Booking",
      title: isCustom ? "Custom theme request received" : "Booking received",
      subject: `${isCustom ? "Custom theme request" : "Booking received"} – ${event.name} on ${firstDate}`,
      message: customerMsg,
    });
    await notify({
      booking,
      recipient: "admin",
      type: isCustom ? "Quote" : "Booking",
      title: isCustom ? "New custom theme request" : "New booking",
      subject: `${isCustom ? "Custom theme request" : "New booking"} – ${name}, ${event.name} on ${firstDate}`,
      message: isCustom
        ? `${name} (${contact})${bookedBy ? ` — booked by ${bookedBy}` : ""} wants a custom ${event.name} theme on ${date} at ${venue} for ${guests} guests. Open Custom Requests in the admin panel to send a quote within ${QUOTE_REPLY_DAYS} days — after that the request expires.`
        : `${name} (${contact})${bookedBy ? ` — booked by ${bookedBy}` : ""} booked ${what} at ${venue} for ${guests} guests. Payment: ${
            method === "Cash" ? `cash (${amount})` : `UPI (${amount}) — ${total <= UPI_LIMIT ? "full or 50% advance" : "50% advance + 50% after event"}`
          }.`,
    });

    res.json({ message: "Booking added successfully", id: bookingId, custom: isCustom });
  } catch (err) {
    console.error("❌ DB ERROR:", err);
    fail(500, "Database error");
  }
});

// ---------- ✅ CUSTOMER: change their own booking ----------
// Own, active booking of the logged-in customer (null if not theirs)
const ownBooking = async (req) => {
  const b = await getBooking(req.params.id);
  return b && b.email === req.auth.email ? b : null;
};

// Booked less than 2 days ago? (checked by the database clock, so the browser can't fake it)
const withinChangeWindow = async (id) => {
  // bookings Dhumal Decorator added himself (phone / in person) are changed through him, not online
  const [row] = await q(`SELECT created_at >= NOW() - INTERVAL ${CHANGE_DAYS} DAY AND source IS NULL AS ok FROM bookings WHERE id = ?`, [id]);
  return !!Number(row?.ok);
};

const futureDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "") && d > new Date().toISOString().split("T")[0];

// 💳 Switch between UPI and Cash (any time before the booking is fully paid)
router.put("/:id/payment-method", requireCustomer, async (req, res) => {
  const method = req.body.method === "Cash" ? "Cash" : req.body.method === "UPI" ? "UPI" : null;
  try {
    const b = await ownBooking(req);
    if (!b) return res.status(404).json({ error: "Booking not found" });
    if (!method) return res.status(400).json({ error: "Choose UPI or Cash" });
    if (b.status === "Cancelled") return res.status(400).json({ error: "This booking is cancelled" });
    if (b.quoteStatus === "Declined") return res.status(400).json({ error: "This custom theme request was declined" });
    if (b.paymentStatus === "Paid") return res.status(400).json({ error: "This booking is already fully paid" });
    if (b.paymentMethod === method) return res.status(400).json({ error: `You are already paying by ${method}` });
    const [waiting] = await q("SELECT id FROM payments WHERE booking_id = ? AND status = 'Submitted'", [b.id]);
    if (waiting) return res.status(409).json({ error: "Please wait until your UPI payment is confirmed, then change the method" });

    await q("UPDATE bookings SET paymentMethod = ? WHERE id = ?", [method, b.id]);
    if (method === "Cash") await q("UPDATE payments SET status = 'Failed' WHERE booking_id = ? AND status = 'Created'", [b.id]);
    const due = rupees(dueAmount(b));
    logEvent(b.id, `Payment method changed to ${method}`, "customer", `${b.paymentMethod} → ${method} · ${due} still to pay`);

    const updated = await getBooking(b.id);
    await notify({
      booking: updated,
      recipient: "admin",
      type: "Booking",
      title: "Payment method changed",
      subject: `${b.name} will now pay by ${method} – Booking #${b.id}`,
      message: `${b.name} changed the payment method of their ${b.eventType} (${b.date}) from ${b.paymentMethod} to ${method}. Still to pay: ${due}.`,
    });
    await notify({
      booking: updated,
      recipient: "customer",
      type: "Booking",
      title: "Payment method changed",
      message:
        method === "Cash"
          ? `You'll now pay ${due} in cash to Dhumal Decorator for your ${b.eventType}. Nothing to pay online.`
          : `You'll now pay ${due} by UPI for your ${b.eventType}. Open My Bookings on the website to pay.`,
    });
    res.json({ message: `Payment method changed to ${method}`, paymentMethod: method });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not change the payment method" });
  }
});

// ✏️ Edit a booking (within 2 days of booking): date(s), venue, guests, UPI ↔ cash, and the contact person
// (only when it was booked for someone else).
// The package and design stay the same — to change those, cancel and book again.
router.put("/:id", requireCustomer, async (req, res) => {
  try {
    const b = await ownBooking(req);
    if (!b) return res.status(404).json({ error: "Booking not found" });
    if (b.status === "Cancelled") return res.status(400).json({ error: "This booking is cancelled" });
    if (b.quoteStatus === "Declined") return res.status(400).json({ error: "This custom theme request was declined" });
    if (!(await withinChangeWindow(b.id)))
      return res.status(403).json({
        error: b.source
          ? "This booking was made with Dhumal Decorator directly. Please call or WhatsApp him to change it."
          : `Bookings can be edited only within ${CHANGE_DAYS} days of booking. Please contact Dhumal Decorator.`,
      });

    // Booked for themselves → name and phone stay as in their account; booked for someone else → can be changed
    const name = b.bookedBy ? cleanName(req.body.name) : b.name;
    const contact = b.bookedBy ? String(req.body.contact || "").trim() : b.contact;
    // UPI ↔ Cash (only while nothing is waiting to be verified and it isn't fully paid)
    const method = req.body.paymentMethod === "Cash" ? "Cash" : req.body.paymentMethod === "UPI" ? "UPI" : b.paymentMethod;
    if (method !== b.paymentMethod) {
      if (b.paymentStatus === "Paid") return res.status(400).json({ error: "This booking is already fully paid" });
      const [waiting] = await q("SELECT id FROM payments WHERE booking_id = ? AND status = 'Submitted'", [b.id]);
      if (waiting) return res.status(409).json({ error: "Please wait until your UPI payment is confirmed, then change the payment method" });
    }
    const venue = String(req.body.venue || "").trim().slice(0, 200);
    const guests = Number(req.body.guests);
    if (!NAME_RE.test(name)) return res.status(400).json({ error: "Please enter a valid name (letters only)" });
    if (!/^[6-9]\d{9}$/.test(contact)) return res.status(400).json({ error: "Please enter a valid 10-digit mobile number" });
    if (venue.length < 2) return res.status(400).json({ error: "Please enter the venue" });
    if (!(guests > 0 && guests <= 100000)) return res.status(400).json({ error: "Please enter the number of guests" });

    let parts = bookingPartsOf(b);
    let date = b.date;
    let lastDate = b.lastDate;
    if (parts) {
      const wanted = Array.isArray(req.body.parts) ? req.body.parts : [];
      parts = parts.map((p) => {
        const w = wanted.find((x) => x?.name === p.name) || {};
        return { ...p, date: w.date || p.date, time: isValidTime(w.time) ? w.time : p.time };
      });
      const bad = parts.find((p) => !futureDate(p.date));
      if (bad) return res.status(400).json({ error: `Please choose a future date for ${bad.name}` });
      parts.sort((x, y) => `${x.date} ${x.time || ""}`.localeCompare(`${y.date} ${y.time || ""}`));
      const span = (new Date(parts.at(-1).date) - new Date(parts[0].date)) / 86400000;
      if (span > MAX_WEDDING_SPAN_DAYS) return res.status(400).json({ error: `All functions must be within ${MAX_WEDDING_SPAN_DAYS} days of each other` });
      date = parts[0].date;
      lastDate = parts.at(-1).date;
    } else {
      date = String(req.body.date || b.date);
      if (!futureDate(date)) return res.status(400).json({ error: "Please choose a future date" });
    }
    const eventTime = parts ? parts[0].time || b.eventTime : isValidTime(req.body.time) ? req.body.time : b.eventTime;

    const newDays = parts ? parts.map((p) => p.date) : [date];
    const oldDays = bookingPartsOf(b) ? bookingPartsOf(b).map((p) => p.date) : [b.date];
    const clash = await firstFullDate(newDays.filter((d) => !oldDays.includes(d)), b.id);
    if (clash) return res.status(409).json({ error: `Sorry, ${niceDay(clash)} is fully booked. Please choose another date.` });

    // What changed (for the history and the emails)
    const changes = [];
    if (name !== b.name) changes.push(`name ${b.name} → ${name}`);
    if (contact !== b.contact) changes.push(`phone ${b.contact} → ${contact}`);
    if (date !== b.date || (lastDate || null) !== (b.lastDate || null) || (parts && JSON.stringify(parts) !== JSON.stringify(bookingPartsOf(b))))
      changes.push(parts ? `dates ${parts.map((p) => `${p.name} ${p.date} ${timeLabel(p.time)}`).join(", ")}` : `date ${b.date} → ${date}`);
    if (!parts && (eventTime || null) !== (b.eventTime || null)) changes.push(`time ${timeLabel(b.eventTime) || "not set"} → ${timeLabel(eventTime)}`);
    if (venue !== b.venue) changes.push(`venue ${b.venue} → ${venue}`);
    if (guests !== Number(b.guests)) changes.push(`guests ${b.guests} → ${guests}`);
    if (method !== b.paymentMethod) changes.push(`payment ${b.paymentMethod} → ${method}`);
    if (!changes.length) return res.status(400).json({ error: "Nothing was changed" });

    await q(
      "UPDATE bookings SET name = ?, contact = ?, date = ?, eventTime = ?, lastDate = ?, parts = ?, venue = ?, guests = ?, paymentMethod = ?, updatedAt = NOW() WHERE id = ?",
      [name, contact, date, eventTime || null, parts ? lastDate : null, parts ? JSON.stringify(parts) : b.parts, venue, guests, method, b.id]
    );
    if (method === "Cash" && b.paymentMethod !== "Cash") {
      await q("UPDATE payments SET status = 'Failed' WHERE booking_id = ? AND status = 'Created'", [b.id]);
    }
    const summary = changes.join(" · ");
    logEvent(b.id, "Booking edited", "customer", summary);

    const updated = await getBooking(b.id);
    await notify({
      booking: updated,
      recipient: "admin",
      type: "Booking",
      title: "Booking changed by customer",
      subject: `Booking #${b.id} changed – ${name}, ${b.eventType}`,
      message: `${b.name} changed their ${b.eventType} booking: ${summary}.`,
    });
    await notify({
      booking: updated,
      recipient: "customer",
      type: "Booking",
      title: "Booking updated",
      subject: `Your booking #${b.id} was updated – ${b.eventType}`,
      message: `Your changes are saved: ${summary}. Dhumal Decorator has been informed.${
        method !== b.paymentMethod
          ? method === "UPI"
            ? " You can now pay by UPI from My Bookings."
            : ` Please pay ${rupees(dueAmount(b))} in cash to Dhumal Decorator.`
          : ""
      }`,
    });
    res.json({ message: "Booking updated", booking: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not save your changes" });
  }
});

// ❌ Cancel a booking (within 2 days of booking). It is kept as "Cancelled" for history.
router.put("/:id/cancel", requireCustomer, async (req, res) => {
  const reason = String(req.body?.reason || "").trim().slice(0, 200);
  try {
    const b = await ownBooking(req);
    if (!b) return res.status(404).json({ error: "Booking not found" });
    if (b.status === "Cancelled") return res.status(400).json({ error: "Already cancelled" });
    if (!(await withinChangeWindow(b.id)))
      return res.status(403).json({
        error: b.source
          ? "This booking was made with Dhumal Decorator directly. Please call or WhatsApp him to change it."
          : `Bookings can be cancelled online only within ${CHANGE_DAYS} days of booking. Please contact Dhumal Decorator.`,
      });

    await q("UPDATE bookings SET status = 'Cancelled', cancelledAt = NOW(), cancelReason = ?, cancelledBy = 'customer' WHERE id = ?", [
      reason || null,
      b.id,
    ]);
    await q("UPDATE payments SET status = 'Failed' WHERE booking_id = ? AND status = 'Created'", [b.id]);
    await q("DELETE FROM assignments WHERE booking_id = ?", [b.id]).catch(() => {});
    logEvent(b.id, "Cancelled", "customer", reason || "Cancelled by the customer");

    const paid = Number(b.paidAmount || 0);
    const [pend] = await q("SELECT COALESCE(SUM(amount), 0) AS n FROM payments WHERE booking_id = ? AND status = 'Submitted'", [b.id]);
    const pending = Number(pend?.n || 0);
    const moneyIn = paid + pending;
    const cancelled = { ...b, status: "Cancelled" };
    await notify({
      booking: cancelled,
      recipient: "customer",
      type: "Cancelled",
      title: "Booking cancelled",
      subject: `Booking cancelled – ${b.eventType} on ${b.date}`,
      message: `You cancelled your ${b.eventType} booking for ${b.date} (Booking #${b.id}).${
        moneyIn > 0 ? ` You had paid ${rupees(moneyIn)} — Dhumal Decorator will refund it as per our Cancellation & Refund Policy.` : ""
      } We hope to decorate for you another time!`,
    });
    await notify({
      booking: cancelled,
      recipient: "admin",
      type: "Cancelled",
      title: "Customer cancelled a booking",
      subject: `Booking #${b.id} cancelled by ${b.name} – ${b.eventType} on ${b.date}`,
      message: `${b.name} cancelled their ${b.eventType} on ${b.date}.${reason ? ` Reason: ${reason}.` : ""}${
        moneyIn > 0 ? ` They paid ${rupees(moneyIn)}${pending ? ` (${rupees(pending)} still to verify)` : ""} — please refund it as per your policy.` : ""
      }`,
    });
    res.json({ message: "Booking cancelled" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not cancel the booking" });
  }
});

// ✅ ADMIN: send a price quote for a custom theme
router.put("/:id/quote", requireAdmin, async (req, res) => {
  const amount = Math.round(Number(req.body.amount));
  const note = String(req.body.note || "").trim().slice(0, 500);

  try {
    const b = await getBooking(req.params.id);
    if (!b || !b.quoteStatus) return res.status(404).json({ error: "Custom request not found" });
    if (b.status === "Cancelled") return res.status(400).json({ error: "This booking is cancelled" });
    if (b.quoteStatus === "Accepted") return res.status(400).json({ error: "Customer already accepted the quote" });
    if (!(amount >= 1000)) return res.status(400).json({ error: "Enter a quote of at least ₹1,000" });
    if (amount > 1000000) return res.status(400).json({ error: "Please check the amount (max ₹10,00,000)" });

    await q("UPDATE bookings SET package = ?, quoteStatus = 'Quoted', quoteNote = ?, quoteWaitingSince = NOW(), expiryWarned = 0 WHERE id = ?", [
      customPackageLabel(amount),
      note || null,
      b.id,
    ]);
    const updated = await getBooking(b.id);
    logEvent(b.id, "Quote sent", "admin", `${rupees(amount)}${note ? ` · ${note}` : ""}`);
    logActivity(req, "Sent quote", "booking", b.id, `${rupees(amount)} for ${b.name}'s ${b.eventType}`);

    await notify({
      booking: updated,
      recipient: "customer",
      type: "Quote",
      title: "Your custom theme quote is ready",
      subject: `Quote ready: ${rupees(amount)} – ${b.eventType} on ${b.date}`,
      message: `Dhumal Decorator has quoted ${rupees(amount)} for your custom ${b.eventType} theme.${
        note ? ` Note: "${note}"` : ""
      } Open My Bookings on the website to accept it, ask for changes or decline it within ${QUOTE_REPLY_DAYS} days — after that the quote expires and your date is released.`,
    });

    res.json({ message: "Quote sent", package: updated.package });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not send quote" });
  }
});

// ✅ CUSTOMER: answer the quote — accept it, ask for changes (e.g. "can you do it for ₹40,000 without the arch?"),
// or decline it. Asking for changes sends it back to Dhumal Decorator, who sends a new quote.
router.put("/:id/quote-response", requireCustomer, async (req, res) => {
  const action = req.body.action || (req.body.accept === true ? "accept" : "decline");
  const message = String(req.body.message || "").trim().slice(0, 500);

  try {
    const b = await getBooking(req.params.id);
    if (!b || b.email !== req.auth.email) return res.status(404).json({ error: "Booking not found" });
    if (b.status === "Cancelled") return res.status(400).json({ error: "This booking is cancelled" });
    if (b.quoteStatus !== "Quoted") return res.status(400).json({ error: "There is no quote waiting for your answer" });
    if (!["accept", "changes", "decline"].includes(action)) return res.status(400).json({ error: "Please choose an answer" });
    if (action === "changes" && message.length < 10) {
      return res.status(400).json({ error: "Please tell Dhumal Decorator what you'd like changed (at least 10 characters)" });
    }

    const amount = rupees(getAmount(b.package));

    if (action === "changes") {
      await q("UPDATE bookings SET quoteStatus = 'Requested', customerNote = ?, quoteWaitingSince = NOW(), expiryWarned = 0 WHERE id = ?", [message, b.id]);
      logEvent(b.id, "Changes requested", "customer", message);
      const updated = await getBooking(b.id);
      await notify({
        booking: updated,
        recipient: "admin",
        type: "Quote",
        title: "Customer asked for changes",
        subject: `${b.name} asked for changes to your quote – ${b.eventType} on ${b.date}`,
        message: `${b.name} would like changes to your quote of ${amount}: "${message}". Open Custom Requests in the admin panel to send a new quote.`,
      });
      await notify({
        booking: updated,
        recipient: "customer",
        type: "Quote",
        title: "Change request sent",
        message: `We've sent your message to Dhumal Decorator: "${message}". You'll get a new quote by email.`,
      });
      return res.json({ message: "Change request sent", quoteStatus: "Requested" });
    }

    const accept = action === "accept";
    await q("UPDATE bookings SET quoteStatus = ?, customerNote = ? WHERE id = ?", [accept ? "Accepted" : "Declined", message || null, b.id]);
    if (!accept) await q("UPDATE bookings SET cancelledBy = 'customer', cancelReason = ? WHERE id = ?", [message || null, b.id]);
    logEvent(b.id, accept ? "Quote accepted" : "Quote declined", "customer", `${b.package}${message ? ` · ${message}` : ""}`);
    const updated = await getBooking(b.id);

    await notify({
      booking: updated,
      recipient: "admin",
      type: "Quote",
      title: accept ? "Quote accepted" : "Quote declined",
      subject: `${accept ? "Quote accepted" : "Quote declined"} – ${b.name}, ${b.eventType} on ${b.date}`,
      message: `${b.name} ${accept ? "accepted" : "declined"} your quote of ${amount} for the custom ${b.eventType} theme.${
        message ? ` Their note: "${message}".` : ""
      }${accept && b.paymentMethod === "Cash" ? " They will pay in cash." : ""}`,
    });
    await notify({
      booking: updated,
      recipient: "customer",
      type: "Quote",
      title: accept ? "Quote accepted" : "Quote declined",
      message: accept
        ? b.paymentMethod === "Cash"
          ? `You accepted the quote of ${amount}. Your custom ${b.eventType} is booked — please pay in cash to Dhumal Decorator.`
          : `You accepted the quote of ${amount}. Pay the 50% advance by UPI to confirm your custom ${b.eventType}.`
        : `You declined the quote for your custom ${b.eventType}. You can book another package any time.`,
    });

    res.json({ message: accept ? "Quote accepted" : "Quote declined", quoteStatus: updated.quoteStatus });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not save your answer" });
  }
});

// ✅ ADMIN: can't do this theme (e.g. not possible at that venue) → decline the request with a reason
router.put("/:id/quote-decline", requireAdmin, async (req, res) => {
  const reason = String(req.body.reason || "").trim().slice(0, 300);
  try {
    const b = await getBooking(req.params.id);
    if (!b || !b.quoteStatus) return res.status(404).json({ error: "Custom request not found" });
    if (!["Requested", "Quoted"].includes(b.quoteStatus)) return res.status(400).json({ error: "This request is already answered" });
    if (reason.length < 5) return res.status(400).json({ error: "Please tell the customer why (a short reason)" });

    await q("UPDATE bookings SET quoteStatus = 'Declined', cancelledBy = 'admin', cancelReason = ? WHERE id = ?", [reason, b.id]);
    logEvent(b.id, "Request declined", "admin", reason);
    logActivity(req, "Declined custom request", "booking", b.id, `${b.name}'s ${b.eventType} — ${reason}`);
    await notify({
      booking: await getBooking(b.id),
      recipient: "customer",
      type: "Quote",
      title: "About your custom theme request",
      subject: `About your custom ${b.eventType} theme – ${b.date}`,
      message: `Thank you for your idea! Unfortunately Dhumal Decorator can't take this custom theme: ${reason}. You can choose one of our ready designs or send a new request any time.`,
    });
    res.json({ message: "Request declined" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not decline" });
  }
});

// ✅ ADMIN: add a booking taken by phone or in person, so the calendar and the "events per day" limit know about it.
// The customer doesn't need an account. If an email is given they get the confirmation email, and if they have
// (or later make) an account with that email, the booking shows up in their My Bookings.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;
router.post("/admin", requireAdmin, async (req, res) => {
  const fail = (status, message, extra = {}) => res.status(status).json({ message, error: message, ...extra });
  const b = req.body || {};
  const name = cleanName(b.name);
  const contact = String(b.contact || "").replace(/\D/g, "").slice(-10);
  const email = String(b.email || "").trim().toLowerCase();
  const venue = String(b.venue || "").trim().slice(0, 200);
  const guests = Math.round(Number(b.guests));
  const source = b.source === "In person" ? "In person" : "Phone";
  const method = b.paymentMethod === "UPI" ? "UPI" : "Cash";
  const note = String(b.note || "").trim().slice(0, 500);
  const isCustom = b.mode === "custom";
  const today = new Date().toISOString().split("T")[0];
  const okDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "") && d >= today;

  if (!NAME_RE.test(name)) return fail(400, "Enter the customer's name (letters only)");
  if (!/^[6-9]\d{9}$/.test(contact)) return fail(400, "Enter a valid 10-digit mobile number");
  if (email && !EMAIL_RE.test(email)) return fail(400, "That email doesn't look right — leave it empty if they don't have one");
  const event = findEvent(b.eventType);
  if (!event) return fail(400, "Choose the event");
  if (venue.length < 3) return fail(400, "Enter the venue");
  if (!(guests > 0)) return fail(400, "Enter the number of guests");

  // What is being booked: wedding functions, one package, or a custom theme at an agreed price
  const multi = !!event.multi && !isCustom;
  let parts = null;
  let label;
  let customTheme = null;
  let chosen = null;
  if (multi) {
    const wanted = Array.isArray(b.parts) ? b.parts : [];
    if (!wanted.length) return fail(400, "Choose at least one function");
    parts = [];
    for (const w of wanted) {
      const p = event.packages.find((x) => x.name === w?.name);
      if (!p) return fail(400, "Choose valid functions");
      if (parts.some((x) => x.name === p.name)) return fail(400, `${p.name} is selected twice`);
      if (!okDate(w.date)) return fail(400, `Choose the date for ${p.name} (today or later)`);
      if (!isValidTime(w.time)) return fail(400, `Choose the time for ${p.name}`);
      parts.push({ name: p.name, price: p.price, date: w.date, time: w.time, design: null, designTitle: null });
    }
    parts.sort((x, y) => `${x.date} ${x.time}`.localeCompare(`${y.date} ${y.time}`));
    label = partsLabel(event, parts);
  } else if (isCustom) {
    const price = Math.round(Number(b.price));
    if (!(price >= 1000) || price > 1000000) return fail(400, "Enter the agreed price (₹1,000 – ₹10,00,000)");
    const description = String(b.description || "").trim();
    if (description.length < 5) return fail(400, "Describe the decoration in a few words");
    label = customPackageLabel(price);
    customTheme = JSON.stringify({ description: description.slice(0, 1000), colours: "", budget: null, references: [] });
  } else {
    chosen = event.packages.find((x) => x.name === b.package);
    if (!chosen) return fail(400, "Choose the package");
    label = packageLabel(chosen);
  }
  const date = multi ? parts[0].date : String(b.date || "");
  const time = multi ? parts[0].time : String(b.time || "");
  if (!multi && !okDate(date)) return fail(400, "Choose the date (today or later)");
  if (!isValidTime(time)) return fail(400, "Choose the start time");

  // 📅 Daily limit — Dhumal Decorator can still choose to take it (he knows his team best)
  const clash = await firstFullDate(multi ? parts.map((p) => p.date) : [date]);
  if (clash && b.override !== true) {
    return fail(409, `${niceDay(clash)} already has ${getSettings().maxEventsPerDay} event(s) — your daily limit.`, { full: true, date: clash });
  }

  try {
    const result = await q(
      `INSERT INTO bookings
       (name, contact, eventType, date, eventTime, lastDate, venue, guests, package, parts, customTheme, quoteStatus,
        paymentMethod, paidAmount, paymentStatus, email, source, adminNote)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'Pending', ?, ?, ?)`,
      [name, contact, event.name, date, time, multi ? parts.at(-1).date : null, venue, guests, label,
       parts ? JSON.stringify(parts) : null, customTheme, isCustom ? "Accepted" : null, method, email, source, note || null]
    );
    const id = result.insertId;
    logEvent(id, source === "Phone" ? "Booked by phone" : "Booked in person", "admin", `${label} · pay by ${method}${clash ? " · over the daily limit" : ""}`);
    logActivity(req, "Added booking", "booking", id, `${name} — ${event.name} on ${date} (${source.toLowerCase()})`);

    const booking = await getBooking(id);
    if (email) {
      const [account] = await q("SELECT id FROM users WHERE email = ? AND emailVerified = 1", [email]);
      const total = getAmount(label);
      const what = multi
        ? parts.map((p) => `${p.name} on ${p.date} at ${timeLabel(p.time)}`).join(", ").replace(/, ([^,]*)$/, " and $1")
        : `${isCustom ? `custom ${event.name} decoration` : chosen.name} on ${date} at ${timeLabel(time)}`;
      const site = String(process.env.SITE_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/$/, "");
      await notify({
        booking,
        recipient: "customer",
        type: "Booking",
        title: "Your booking is confirmed",
        subject: `Booking confirmed – ${event.name} on ${date}`,
        message: `Thank you ${name.split(" ")[0]}! As discussed with Dhumal Decorator, your ${what} is booked. ${
          method === "Cash" ? `Please pay ${rupees(total)} in cash to Dhumal Decorator.` : `Total ${rupees(total)}, payable by UPI.`
        }${account ? " You can see it any time in My Bookings on the website." : ` Create an account with ${email} on our website to see it online.`}`,
        buttons: account ? [{ label: "View my booking", url: `${site}/payments` }] : [{ label: "Create an account", url: `${site}/signup` }],
      });
    }
    res.json({ message: "Booking added", id, booking });
  } catch (err) {
    console.error("❌ DB ERROR:", err);
    fail(500, "Could not save the booking");
  }
});

// ✅ GET ALL BOOKINGS (ADMIN)
router.get("/", requireAdmin, (req, res) => {
  db.query("SELECT b.*, (SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.booking_id = b.id AND p.status = 'Submitted') AS pendingAmount FROM bookings b ORDER BY b.id DESC", (err, result) => {
    if (err) return res.status(500).json(err);
    res.json(result);
  });
});

// ✅ GET USER-SPECIFIC BOOKINGS
router.get("/mine", requireCustomer, (req, res) => {
  const { email } = req.auth; // only the logged-in customer's own bookings

  // pendingAmount = UPI payment the customer submitted, waiting for the decorator to confirm
  // changeUntil = until when the customer can still edit / cancel it themselves
  const sql = `SELECT b.*, (SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.booking_id = b.id AND p.status = 'Submitted') AS pendingAmount,
                      DATE_ADD(b.created_at, INTERVAL ${CHANGE_DAYS} DAY) AS changeUntil,
                      (b.created_at >= NOW() - INTERVAL ${CHANGE_DAYS} DAY AND b.source IS NULL) AS canChange
               FROM bookings b WHERE b.email = ? ORDER BY b.id DESC`;

  db.query(sql, [email], (err, result) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: "DB error" });
    }
    res.json(result.map(({ adminNote, ...b }) => b)); // the decorator's private note stays private
  });
});

// ✅ PAYMENT HISTORY of the logged-in customer (every payment on every booking, newest first)
router.get("/my-payments", requireCustomer, async (req, res) => {
  try {
    const rows = await q(
      `SELECT p.id, p.booking_id, p.amount, p.type, p.method, p.status, p.utr, p.note,
              COALESCE(p.paid_at, p.submitted_at, p.created_at) AS at,
              b.eventType, b.package, b.date, b.name, b.status AS bookingStatus
       FROM payments p JOIN bookings b ON b.id = p.booking_id
       WHERE b.email = ? AND p.status IN ('Paid', 'Submitted', 'Rejected')
       ORDER BY at DESC, p.id DESC`,
      [req.auth.email]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load your payments" });
  }
});

// ✅ BOOKING HISTORY (timeline) — the customer who owns it, or the admin
router.get("/:id/history", optionalAuth, async (req, res) => {
  try {
    const booking = await getBooking(req.params.id);
    if (!canSeeBooking(req.auth, booking)) return res.status(404).json({ error: "Booking not found" });
    res.json(await bookingHistory(booking.id));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load the history" });
  }
});

// ✅ GET ONE BOOKING (checkout + receipt pages). Only the owner's email can read it.
router.get("/:id", optionalAuth, async (req, res) => {
  try {
    const booking = await getBooking(req.params.id);
    if (!canSeeBooking(req.auth, booking)) {
      return res.status(404).json({ error: "Booking not found" });
    }
    // All successful payments for this booking (advance, balance, cash) — shown on the receipt
    const payments = await q(
      `SELECT id, amount, type, method, razorpay_payment_id, upi_id, utr, paid_at
       FROM payments WHERE booking_id = ? AND status = 'Paid' ORDER BY paid_at, id`,
      [booking.id]
    );
    // UPI payments the customer submitted that the decorator hasn't confirmed yet
    const pending = await q(
      "SELECT id, amount, type, utr, submitted_at FROM payments WHERE booking_id = ? AND status = 'Submitted'",
      [booking.id]
    );
    const { adminNote, ...shown } = booking;
    res.json({ ...(req.auth?.role === "admin" ? booking : shown), payments, pending });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "DB error" });
  }
});

// ✅ CANCEL BOOKING (admin) — the booking is kept (marked Cancelled) for history & reports,
// and the customer gets a cancellation email
router.delete("/:id", requireAdmin, async (req, res) => {
  const reason = String(req.body?.reason || "").trim().slice(0, 200);
  try {
    const booking = await getBooking(req.params.id);
    if (!booking) return res.status(404).json({ message: "Booking not found" });
    if (booking.status === "Cancelled") return res.status(400).json({ message: "Already cancelled" });

    await q("UPDATE bookings SET status = 'Cancelled', cancelledAt = NOW(), cancelReason = ?, cancelledBy = 'admin' WHERE id = ?", [reason || null, booking.id]);
    logEvent(booking.id, "Cancelled", "admin", reason || null);
    logActivity(req, "Cancelled booking", "booking", booking.id, `${booking.name}'s ${booking.eventType} on ${booking.date}${reason ? ` — ${reason}` : ""}`);
    await q("UPDATE payments SET status = 'Failed' WHERE booking_id = ? AND status = 'Created'", [booking.id]);
    await q("DELETE FROM assignments WHERE booking_id = ?", [booking.id]).catch(() => {});

    const paid = Number(booking.paidAmount || 0);
    await notify({
      booking: { ...booking, status: "Cancelled" },
      recipient: "customer",
      type: "Cancelled",
      title: "Booking cancelled",
      subject: `Booking cancelled – ${booking.eventType} on ${booking.date}`,
      message: `Your ${booking.eventType} booking for ${booking.date} (Booking #${booking.id}) has been cancelled by Dhumal Decorator.${
        reason ? ` Reason: ${reason}.` : ""
      }${paid > 0 ? ` You had paid ${rupees(paid)} — the refund will be made as per our Cancellation & Refund Policy.` : ""} For any questions, just reply to this email.`,
    });

    res.json({ message: "Booking cancelled" });
  } catch (err) {
    console.error("❌ Cancel error:", err);
    res.status(500).json({ message: "Could not cancel" });
  }
});

// ✅ ADMIN: decorator received the remaining money in cash → record it and mark the booking Paid
router.put("/:id/cash-received", requireAdmin, async (req, res) => {
  const { id } = req.params;

  try {
    const booking = await getBooking(id);
    if (!booking) return res.status(404).json({ error: "Booking not found" });

    if (booking.status === "Cancelled") return res.status(400).json({ error: "This booking is cancelled" });
    if (booking.quoteStatus && booking.quoteStatus !== "Accepted") {
      return res.status(400).json({ error: "The customer hasn't accepted a quote for this custom theme yet" });
    }
    const amount = dueAmount(booking);
    if (amount <= 0 || booking.paymentStatus === "Paid") return res.status(400).json({ error: "Already paid" });

    await q(
      `INSERT INTO payments (booking_id, amount, type, method, status, paid_at)
       VALUES (?, ?, 'cash', 'Cash', 'Paid', NOW())`,
      [booking.id, amount]
    );
    const total = getAmount(booking.package);
    await q("UPDATE bookings SET paymentStatus = 'Paid', paidAmount = ?, paidAt = NOW() WHERE id = ?", [total, id]);
    logEvent(booking.id, "Fully paid", "admin", `${rupees(amount)} (cash) · recorded by Dhumal Decorator`);
    logActivity(req, "Recorded cash payment", "booking", booking.id, `${rupees(amount)} from ${booking.name}`);

    // 🔔 Cash receipt email to the customer
    await notify({
      booking: { ...booking, paymentStatus: "Paid", paidAmount: total },
      recipient: "customer",
      type: "Payment",
      title: "Cash payment received",
      subject: `Payment received – ${booking.eventType} on ${booking.date}`,
      message: `Dhumal Decorator has received your cash payment of ${rupees(amount)} for your ${booking.eventType}. Your booking is fully paid. Thank you!`,
      extraDetails: [["This payment", `${rupees(amount)} (cash)`]],
    });

    res.json({ message: "Marked as paid", amount });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Update failed" });
  }
});

export default router;
