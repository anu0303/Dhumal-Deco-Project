import { useEffect, useState } from "react";

// ✅ Turns a design file name from events.js (e.g. "Birthday3.jpg") into the real image URL.
// Vite bundles every photo in src/assets automatically.
// (old Christian-wedding / corporate photos are left out on purpose — those events were removed)
const images = import.meta.glob(
  ["../assets/*.{jpg,jpeg,png,webp}", "!../assets/{christian,Corporate,corp-*,wed-christian-*}.*"],
  { eager: true, import: "default" }
);

import { SERVER } from "../api";

// Built-in photo (src/assets) OR a photo the decorator uploaded from the admin panel ("uploads/designs/…")
export const designImage = (file) =>
  !file ? undefined : String(file).startsWith("uploads/") ? `${SERVER}/${file}` : images[`../assets/${file}`];

// Only the designs whose photo is actually in src/assets
export const shownDesigns = (pkg) => (pkg?.designs || []).filter((d) => designImage(d.file));

// ✅ Every design of an event: built-in ones (events.js) + the decorator's uploaded work.
// Returns [{ file, title, packageName }] — packageName null = "fits any package of this event".
export const allEventDesigns = (event, uploaded = []) => [
  ...uploaded.map((u) => ({ file: u.file, title: u.title, packageName: u.packageName || null })),
  ...(event?.packages || []).flatMap((p) => shownDesigns(p).map((d) => ({ ...d, packageName: p.name }))),
];

// Loads the decorator's uploaded designs for one event (or all events when eventName is empty)
export const useUploadedDesigns = (eventName) => {
  const [designs, setDesigns] = useState([]);
  useEffect(() => {
    let alive = true;
    fetch(`${SERVER}/api/designs${eventName ? `?event=${encodeURIComponent(eventName)}` : ""}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => alive && setDesigns(Array.isArray(rows) ? rows : []))
      .catch(() => alive && setDesigns([]));
    return () => {
      alive = false;
    };
  }, [eventName]);
  return designs;
};

// Design shown for a booking (or one wedding function): photo + name
export const bookingDesign = (event, file, savedTitle) => {
  if (!file) return null;
  const builtIn = (event?.packages || []).flatMap((p) => p.designs || []).find((d) => d.file === file);
  const title = savedTitle || builtIn?.title;
  return designImage(file) ? { file, title: title || "Chosen design" } : null;
};
