// ✅ One place for all event types and their decoration packages.
// Used by the booking page AND by the backend (so prices can't be changed from the browser).
// `slug` matches the package page URL (/package/birthday etc.). `cover` = photo shown on the event cards.
// ⚠️ Prices are sample values — confirm them with Dhumal Decorator and edit here.
// `designs` = theme photos customers can pick. Put the photo in src/assets and add { file, title } here.
// A design whose photo isn't in src/assets yet is simply hidden (the package shows "photos coming soon").
export const EVENTS = [
  {
    name: "Birthday",
    slug: "birthday",
    cover: "bday-1st-1.jpg",
    tagline: "From first birthdays to milestone 60ths",
    packages: [
      { name: "1st Birthday", price: 35000, desc: "Theme backdrop, balloon arch, cake table, name board", designs: [{ file: "bday-1st-1.jpg", title: "Pink & Gold ONE Balloon Wall" }, { file: "bday-1st-2.jpg", title: "Blush Pink Banquet" }] },
      { name: "Kids Theme Birthday", price: 25000, desc: "Jungle / balloon theme, dessert table, entry gate", designs: [{ file: "kids-jungle-birthday.jpg", title: "Jungle Safari Party" }, { file: "kids-balloon-birthday.jpg", title: "Pastel Balloon Party" }] },
      { name: "18th Birthday", price: 30000, desc: "Neon or LED backdrop, photo booth, balloon ceiling", designs: [{ file: "18th-neon-birthday.jpg", title: "Neon Happy Birthday Wall" }, { file: "18th-balloon-birthday.jpg", title: "Marquee 18 Balloon Arch" }] },
      { name: "21st Birthday", price: 30000, desc: "Party theme, marquee numbers, photo corner", designs: [{ file: "bday-21st-1.jpg", title: "Glam Neon 21 Party" }] },
      { name: "50th Birthday", price: 40000, desc: "Elegant stage, floral backdrop, golden theme", designs: [{ file: "bday-50th-2.jpg", title: "Gold & Black 50 Lounge" }, { file: "bday-50th-1.jpg", title: "Gold Tinsel Cheers Table" }] },
      { name: "60th Birthday (Shashtipurti)", price: 45000, desc: "Traditional stage, fresh flowers, seating for elders", designs: [{ file: "60th-birthday-floral.jpg", title: "Floral Stage with Drapes" }] },
    ],
  },
  {
    // ✅ Engagement is part of the wedding. Customers can book ONE function (e.g. only Haldi),
    // a few of them, or the full wedding package — each function has its own date and design.
    name: "Wedding",
    slug: "marriage",
    aliases: ["engagement"], // old "Engagement" bookings / links now belong to Wedding
    multi: true,
    cover: "wed-hindu-1.jpg",
    tagline: "Hindu wedding functions — engagement, haldi, mehendi, mandap and reception. Book one function or all",
    packages: [
      // `group`: only one package of a group can be chosen (one engagement style, one wedding style)
      { name: "Ring Ceremony", short: "Engagement", group: "engagement", price: 60000, desc: "Engagement stage, floral backdrop, ring platter", designs: [{ file: "eng-ring-1.jpg", title: "Floral Arch Engagement Stage" }, { file: "eng-ring-2.jpg", title: "Rose Petal Ring Platter" }] },
      { name: "Sakharpuda / Roka", short: "Sakharpuda", group: "engagement", price: 45000, desc: "Traditional engagement stage, flowers, family seating", designs: [{ file: "sakharpuda-stage.jpg", title: "Floral Ring Arch Stage" }] },
      { name: "Haldi Ceremony", short: "Haldi", price: 35000, desc: "Yellow theme, marigold backdrop, seating", designs: [{ file: "wed-haldi-1.jpg", title: "Golden Kalash & Marigold" }, { file: "wed-haldi-2.jpg", title: "Haldi Carnival Entrance" }] },
      { name: "Mehendi Ceremony", short: "Mehendi", price: 35000, desc: "Colourful umbrellas, floor seating, backdrop", designs: [{ file: "wed-mehendi-1.jpg", title: "Citrus Floral Welcome" }, { file: "wed-mehendi-2.jpg", title: "Garden Mehendi Lounge" }] },
      { name: "Hindu Wedding (Mandap)", short: "Wedding (Mandap)", group: "wedding", price: 150000, desc: "Mandap, stage, entrance, fresh flower decor", designs: [{ file: "wed-hindu-1.jpg", title: "Chandelier Floral Mandap" }, { file: "wed-hindu-2.jpg", title: "Royal Fort Red Mandap" }] },
      { name: "Wedding Reception", short: "Reception", price: 90000, desc: "Grand stage, LED lights, entrance and table decor", designs: [{ file: "wed-reception-1.jpg", title: "Golden Arches Stage" }, { file: "wed-reception-2.jpg", title: "Palace White Floral Stage" }] },
    ],
  },
  {
    name: "Anniversary",
    slug: "anniversary",
    cover: "anniv-1st-1.jpg",
    tagline: "Candlelight dinners to golden jubilees",
    packages: [
      { name: "1st Anniversary", price: 30000, desc: "Romantic backdrop, candles, balloon decor", designs: [{ file: "anniv-1st-1.jpg", title: "Seaside Candlelight Dinner" }, { file: "anniv-1st-2.jpg", title: "Red Rose Dinner Table" }] },
      { name: "25th Silver Jubilee", price: 50000, desc: "Silver theme stage, flowers, cake table", designs: [{ file: "anniv-25th-1.jpg", title: "Lavender 25 Cake Table" }] },
      { name: "50th Golden Jubilee", price: 60000, desc: "Golden theme stage, floral decor, photo wall", designs: [{ file: "50th-anniversary-gold.jpg", title: "Gold Tinsel 50 Setup" }] },
    ],
  },
  {
    name: "Baby Shower",
    slug: "baby-shower",
    cover: "baby-theme-4.jpg",
    tagline: "Godh bharai, theme showers and naming",
    packages: [
      { name: "Godh Bharai (Traditional)", price: 25000, desc: "Swing / jhula, flowers, traditional backdrop", designs: [{ file: "baby-godh-1.jpg", title: "Pink & Blue Godh Bharai Backdrop" }] },
      { name: "Theme Baby Shower", price: 30000, desc: "Pastel theme, balloons, games corner", designs: [{ file: "baby-theme-4.jpg", title: "Pink & Blue Dessert Table" }, { file: "baby-theme-1.jpg", title: "White Drape Welcome Arch" }, { file: "baby-theme-2.jpg", title: "Gold & White Baby Balloons" }, { file: "baby-theme-3.jpg", title: "Pastel Favour Table" }] },
      { name: "Naming Ceremony (Barsa)", price: 20000, desc: "Cradle decor, flowers, name board", designs: [{ file: "naming-ceremony-floral.jpg", title: "Pink Floral Cradle Setup" }] },
    ],
  },
  {
    name: "Munj Ceremony",
    slug: "munj-ceremony",
    cover: "munj-1.jpg",
    tagline: "Traditional thread ceremony setups",
    packages: [
      { name: "Traditional Munj", price: 30000, desc: "Traditional mandap, flowers, seating", designs: [{ file: "munj-1.jpg", title: "Sacred Thread Puja Setup" }, { file: "munj-2.jpg", title: "Marigold Puja Thali" }] },
    ],
  },
];

// "birthday" or "Birthday" -> the Birthday event ("Engagement" -> Wedding)
export const findEvent = (value) => {
  const v = String(value || "").toLowerCase();
  return EVENTS.find((e) => e.slug === v || e.name.toLowerCase() === v || e.aliases?.includes(v));
};

export const formatRupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

// Stored in the booking as "21st Birthday - ₹30,000" (the price is read back from this text)
export const packageLabel = (p) => `${p.name} - ${formatRupees(p.price)}`;

// Find a package by its stored label, only inside the given event
export const findPackage = (eventName, label) =>
  findEvent(eventName)?.packages.find((p) => packageLabel(p) === label);

// Find one design (theme photo) inside a package
export const findDesign = (pkg, file) => pkg?.designs?.find((d) => d.file === file);

// Label for a custom theme booking before / after the decorator's quote
export const CUSTOM_THEME = "Custom Theme";
export const customPackageLabel = (price) => (price ? `${CUSTOM_THEME} - ₹${Number(price).toLocaleString("en-IN")}` : `${CUSTOM_THEME} (quote pending)`);

// Lowest package price of an event ("from ₹20,000")
export const startingPrice = (event) => (event.packages.length ? Math.min(...event.packages.map((p) => p.price)) : 0);

// ---------- Wedding: one or more functions in one booking ----------
// Full wedding package = engagement + haldi + mehendi + wedding + reception (first choice of each group)
export const fullPackageNames = (event) => {
  const seen = new Set();
  return event.packages
    .filter((p) => {
      if (!p.group) return true;
      if (seen.has(p.group)) return false;
      seen.add(p.group);
      return true;
    })
    .map((p) => p.name);
};

// true when one package of every group + every ungrouped package is chosen
export const isFullPackage = (event, names) => {
  const chosen = event.packages.filter((p) => names.includes(p.name));
  const groups = new Set(event.packages.filter((p) => p.group).map((p) => p.group));
  const chosenGroups = new Set(chosen.filter((p) => p.group).map((p) => p.group));
  return (
    event.packages.filter((p) => !p.group).every((p) => names.includes(p.name)) &&
    [...groups].every((g) => chosenGroups.has(g))
  );
};

// Stored as "Full Wedding Package - ₹3,70,000" or "Haldi + Reception - ₹1,25,000"
// (keeps the "Name - ₹amount" format so the price can be read back like any other package)
export const partsLabel = (event, parts) => {
  const total = parts.reduce((sum, p) => sum + p.price, 0);
  const pkgs = parts.map((p) => event.packages.find((x) => x.name === p.name)).filter(Boolean);
  const name = isFullPackage(event, parts.map((p) => p.name))
    ? `Full ${event.name} Package`
    : pkgs.length === 1
    ? pkgs[0].name
    : pkgs.map((p) => p.short || p.name).join(" + ");
  return `${name} - ${formatRupees(total)}`;
};

// Booking row -> [{ name, price, date, design }] (null for normal one-package bookings)
export const bookingParts = (booking) => {
  if (!booking?.parts) return null;
  try {
    const parts = typeof booking.parts === "string" ? JSON.parse(booking.parts) : booking.parts;
    return Array.isArray(parts) && parts.length ? parts : null;
  } catch {
    return null;
  }
};

// ---------- Event time ----------
// Times customers can choose: every 30 minutes from 6:00 am to 11:30 pm ("HH:MM", 24-hour, as saved)
export const TIME_SLOTS = Array.from({ length: 36 }, (_, i) => {
  const mins = 6 * 60 + i * 30;
  return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
});
export const isValidTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t || ""));
// "18:30" -> "6:30 pm"
export const timeLabel = (t) => {
  if (!isValidTime(t)) return "";
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};

// Last function date (balance is paid after the LAST function)
export const lastEventDate = (booking) => {
  const parts = bookingParts(booking);
  return parts ? parts.map((p) => p.date).sort().at(-1) : booking?.date;
};

// ---------- Packages & prices managed from the admin panel ----------
// The packages written above are only the STARTING catalogue. They are copied into the database once,
// and after that Dhumal Decorator edits prices / adds / hides packages in Admin → Events & Packages.
// applyCatalog() replaces each event's packages with the database rows (used by the website AND the server).
const DEFAULT_DESIGNS = Object.fromEntries(
  EVENTS.flatMap((e) => e.packages.map((p) => [`${e.name}|${p.name}`, p.designs || []]))
);

export const DEFAULT_PACKAGES = EVENTS.flatMap((e) =>
  e.packages.map((p, i) => ({
    eventType: e.name,
    name: p.name,
    short: p.short || null,
    grp: p.group || null,
    price: p.price,
    description: p.desc || "",
    sortOrder: i,
    designKey: p.name, // built-in photos stay linked even if the package is renamed
  }))
);

export const applyCatalog = (rows) => {
  if (!Array.isArray(rows) || !rows.length) return;
  for (const e of EVENTS) {
    e.packages = rows
      .filter((r) => r.eventType === e.name && Number(r.active) !== 0)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
      .map((r) => ({
        id: r.id,
        name: r.name,
        price: Number(r.price),
        desc: r.description || "",
        ...(r.short ? { short: r.short } : {}),
        ...(r.grp ? { group: r.grp } : {}),
        designs: DEFAULT_DESIGNS[`${e.name}|${r.designKey || r.name}`] || [],
      }));
  }
};

// Events that currently have at least one package (an event with every package hidden is not shown)
export const activeEvents = () => EVENTS.filter((e) => e.packages.length > 0);
