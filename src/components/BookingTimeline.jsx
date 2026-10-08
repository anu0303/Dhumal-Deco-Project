import { useEffect, useState } from "react";
import { API, authFetch, adminFetch } from "../api";

// Booking history: every step of a booking with date & time (customer and admin see the same story).
// A simple vertical line with coloured dots, like order tracking on real shopping sites.
const DOT = (action) => {
  if (/Cancelled|rejected|declined/i.test(action)) return "bg-pink-600";
  if (/Fully paid|Payment received|accepted/i.test(action)) return "bg-green-600";
  if (/submitted|Changes requested/i.test(action)) return "bg-gold-500";
  return "bg-purple-700";
};

export default function BookingTimeline({ bookingId, admin = false }) {
  const [events, setEvents] = useState(null);

  useEffect(() => {
    (admin ? adminFetch : authFetch)(`${API}/bookings/${bookingId}/history`)
      .then((r) => r.json())
      .then((rows) => setEvents(Array.isArray(rows) ? rows : []))
      .catch(() => setEvents([]));
  }, [bookingId, admin]);

  if (!events) return <p className="text-xs text-ink/40 py-2">Loading history…</p>;
  if (!events.length) return <p className="text-xs text-ink/40 py-2">No history yet.</p>;

  // Customers don't need to see internal admin steps like staff assignments
  const shown = admin ? events : events.filter((e) => !/assigned/i.test(e.action));
  const who = (actor) => (actor === "customer" ? (admin ? "Customer" : "You") : actor === "admin" ? "Dhumal Decorator" : "Automatic");

  return (
    <ol className="relative border-l border-purple-200 ml-1.5 space-y-4 py-1">
      {shown.map((e) => (
        <li key={e.id} className="ml-4">
          <span className={`absolute -left-[5px] mt-1.5 w-2.5 h-2.5 rounded-full ring-4 ring-white ${DOT(e.action)}`} />
          <p className="text-sm font-medium text-ink leading-tight">{e.action}</p>
          {e.details && <p className="text-xs text-ink/60">{e.details}</p>}
          <p className="text-[11px] text-ink/40">
            {new Date(e.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })} · {who(e.actor)}
          </p>
        </li>
      ))}
    </ol>
  );
}
