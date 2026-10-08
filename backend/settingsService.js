import { q } from "./notificationService.js";

// ✅ Settings Dhumal Decorator can change in the admin panel (stored in the database)
//   maxEventsPerDay — how many events his team can decorate on one day. When a date has this many
//                     bookings, customers see it crossed out in the calendar and can't book it.
const DEFAULTS = { maxEventsPerDay: 2 }; // test value — set the real number in Admin → Events & Packages

const cache = { ...DEFAULTS };

export const initSettings = async () => {
  await q(`CREATE TABLE IF NOT EXISTS app_settings (
    name VARCHAR(50) PRIMARY KEY,
    value VARCHAR(255) NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`);
  const rows = await q("SELECT name, value FROM app_settings");
  for (const r of rows) if (r.name in DEFAULTS) cache[r.name] = Number(r.value);
  console.log(`✅ Settings ready (max ${cache.maxEventsPerDay} events per day)`);
};

export const getSettings = () => ({ ...cache });

export const setMaxEventsPerDay = async (n) => {
  cache.maxEventsPerDay = n;
  await q("INSERT INTO app_settings (name, value) VALUES ('maxEventsPerDay', ?) ON DUPLICATE KEY UPDATE value = VALUES(value)", [String(n)]);
};

// Every event day of a booking (a wedding can have several functions on different days)
const daysOf = (b) => {
  try {
    const parts = typeof b.parts === "string" ? JSON.parse(b.parts) : b.parts;
    if (Array.isArray(parts) && parts.length) return [...new Set(parts.map((p) => p.date))];
  } catch {
    /* single event */
  }
  return [b.date];
};

// { "2026-12-20": 2, … } — number of active bookings on each upcoming day
// (cancelled bookings and declined custom quotes don't count)
export const bookingsPerDay = async (excludeBookingId = null) => {
  const rows = await q(
    `SELECT id, date, parts FROM bookings
     WHERE COALESCE(status, 'Active') <> 'Cancelled' AND COALESCE(quoteStatus, '') <> 'Declined'
       AND COALESCE(lastDate, date) >= CURDATE() AND id <> ?`,
    [excludeBookingId || 0]
  );
  const count = {};
  for (const b of rows) for (const d of daysOf(b)) count[d] = (count[d] || 0) + 1;
  return count;
};

// Dates that can't take another booking
export const fullDates = async (excludeBookingId = null) => {
  const count = await bookingsPerDay(excludeBookingId);
  return Object.keys(count)
    .filter((d) => count[d] >= cache.maxEventsPerDay)
    .sort();
};

// First wanted date that is already full (or null if all are free)
export const firstFullDate = async (dates, excludeBookingId = null) => {
  const full = new Set(await fullDates(excludeBookingId));
  return dates.find((d) => full.has(d)) || null;
};
