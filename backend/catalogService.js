import { q } from "./notificationService.js";
import { EVENTS, DEFAULT_PACKAGES, applyCatalog } from "../src/data/events.js";

// ✅ Packages & prices live in the database so the admin can change them without touching code.
// On the first start the table is filled with the starting catalogue from src/data/events.js.

export const initCatalog = async () => {
  await q(`
    CREATE TABLE IF NOT EXISTS packages (
      id INT AUTO_INCREMENT PRIMARY KEY,
      eventType VARCHAR(50) NOT NULL,
      name VARCHAR(100) NOT NULL,
      short VARCHAR(50) NULL,
      grp VARCHAR(30) NULL,
      price INT NOT NULL,
      description VARCHAR(255) NULL,
      active TINYINT(1) NOT NULL DEFAULT 1,
      sortOrder INT NOT NULL DEFAULT 0,
      designKey VARCHAR(100) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_event_name (eventType, name)
    )
  `);
  const [{ n }] = await q("SELECT COUNT(*) AS n FROM packages");
  if (Number(n) === 0) {
    for (const p of DEFAULT_PACKAGES) {
      await q(
        "INSERT INTO packages (eventType, name, short, grp, price, description, sortOrder, designKey) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [p.eventType, p.name, p.short, p.grp, p.price, p.description, p.sortOrder, p.designKey]
      );
    }
    console.log(`✅ Packages table filled with ${DEFAULT_PACKAGES.length} starting packages`);
  }
  await runCatalogChanges();
  await reloadCatalog();
  console.log("✅ Packages & prices loaded from the database");
};

// One-time catalogue changes. Each runs only once.
// Removed for good: Christian Wedding, Corporate events and the "Simple ..." package —
// Dhumal Decorator doesn't offer them. Their packages, design photos and any old (test) bookings are deleted.
const REMOVED_BOOKINGS =
  "SELECT id FROM bookings WHERE eventType = 'Corporate' OR LOWER(package) LIKE '%christian%' OR LOWER(package) LIKE '%simple%'";
const CHANGES = [
  {
    key: "2026-09-remove-christian-corporate",
    sql: "DELETE FROM packages WHERE name = 'Christian Wedding' OR eventType = 'Corporate'",
  },
  {
    key: "2026-09-remove-christian-corporate-photos",
    sql: "DELETE FROM designs WHERE packageName = 'Christian Wedding' OR eventType = 'Corporate'",
  },
  {
    key: "2026-10-remove-christian-corporate-simple-all",
    sql: [
      "DELETE FROM packages WHERE eventType = 'Corporate' OR LOWER(name) LIKE '%christian%' OR LOWER(name) LIKE '%simple%'",
      "DELETE FROM designs WHERE eventType = 'Corporate' OR LOWER(COALESCE(packageName, '')) LIKE '%christian%' OR LOWER(COALESCE(packageName, '')) LIKE '%simple%' OR LOWER(title) LIKE '%christian%'",
      `DELETE FROM payments WHERE booking_id IN (${REMOVED_BOOKINGS})`,
      `DELETE FROM assignments WHERE booking_id IN (${REMOVED_BOOKINGS})`,
      `DELETE FROM booking_events WHERE booking_id IN (${REMOVED_BOOKINGS})`,
      `DELETE FROM notifications WHERE booking_id IN (${REMOVED_BOOKINGS})`,
      REMOVED_BOOKINGS.replace("SELECT id FROM", "DELETE FROM"),
    ],
  },
];

const runCatalogChanges = async () => {
  await q("CREATE TABLE IF NOT EXISTS app_changes (change_key VARCHAR(80) PRIMARY KEY, done_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)");
  for (const c of CHANGES) {
    const [done] = await q("SELECT change_key FROM app_changes WHERE change_key = ?", [c.key]);
    if (done) continue;
    for (const sql of [].concat(c.sql)) {
      try {
        await q(sql);
      } catch (err) {
        // a table that doesn't exist yet (fresh install) has nothing to clean
        if (err.code !== "ER_NO_SUCH_TABLE") throw err;
      }
    }
    await q("INSERT INTO app_changes (change_key) VALUES (?)", [c.key]);
    console.log(`✅ Catalogue updated: ${c.key}`);
  }
};

// Re-read the packages after the admin changes something (server-side price checks use EVENTS)
export const reloadCatalog = async () => {
  const rows = await q("SELECT * FROM packages ORDER BY eventType, sortOrder, id");
  applyCatalog(rows);
  return rows;
};

export const allPackages = () => q("SELECT * FROM packages ORDER BY eventType, sortOrder, id");

export const eventNames = () => EVENTS.map((e) => e.name);
