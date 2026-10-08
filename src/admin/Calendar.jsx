import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Card, PageHeader, Spinner, rupees } from "./ui";
import AddBooking from "./AddBooking";
import { API, adminFetch } from "../api";
import { timeLabel } from "../data/events";

// ✅ Calendar — every event of the month at a glance. Click a day to see that day's schedule in time order,
// with venue, customer, package and the staff / vehicles / items assigned to it.
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const pad = (n) => String(n).padStart(2, "0");
const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const todayISO = () => {
  const t = new Date();
  return iso(t.getFullYear(), t.getMonth(), t.getDate());
};
const longDate = (d) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

const payText = (e) => {
  if (e.custom && e.quoteStatus !== "Accepted") return e.quoteStatus === "Quoted" ? "Quote sent" : "Needs quote";
  if (e.paymentStatus === "Paid") return "Paid";
  if (e.paid > 0) return `${rupees(e.paid)} of ${rupees(e.total)} paid`;
  return e.paymentMethod === "Cash" ? "Cash at venue" : "Not paid yet";
};

export default function Calendar() {
  const now = new Date();
  const [view, setView] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(todayISO());
  const [adding, setAdding] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const monthKey = `${view.y}-${pad(view.m + 1)}`;
  useEffect(() => {
    setData(null);
    adminFetch(`${API}/admin/calendar?month=${monthKey}`)
      .then((r) => r.json())
      .then((d) => setData(d?.events ? d : { events: [], maxPerDay: 2 }))
      .catch(() => setData({ events: [], maxPerDay: 2 }));
  }, [monthKey, reloadKey]);

  // Events grouped by day
  const byDay = useMemo(() => {
    const map = {};
    (data?.events || []).forEach((e) => (map[e.date] = [...(map[e.date] || []), e]));
    return map;
  }, [data]);

  // When the month changes: select today (if it's in this month) or the first day with events
  useEffect(() => {
    if (!data) return;
    if (selected.startsWith(monthKey)) return;
    const firstBusy = Object.keys(byDay).sort()[0];
    setSelected(firstBusy || `${monthKey}-01`);
  }, [data]);

  const move = (step) =>
    setView(({ y, m }) => {
      const d = new Date(y, m + step, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  const goToday = () => {
    setView({ y: now.getFullYear(), m: now.getMonth() });
    setSelected(todayISO());
  };

  const firstWeekday = (new Date(view.y, view.m, 1).getDay() + 6) % 7; // Monday first
  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
  const max = data?.maxPerDay || 2;
  const dayEvents = byDay[selected] || [];
  const monthTotal = data?.events.length || 0;

  return (
    <div>
      <PageHeader title="Calendar" subtitle="All your events by day — click a date to see its schedule" />

      <div className="grid xl:grid-cols-[1fr_380px] gap-6 items-start">
        {/* MONTH */}
        <Card className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-1">
              <button onClick={() => move(-1)} className="p-2 rounded-full hover:bg-purple-50" aria-label="Previous month">
                <ChevronLeft size={18} />
              </button>
              <p className="font-display text-xl text-purple-900 w-44 text-center">
                {MONTHS[view.m]} {view.y}
              </p>
              <button onClick={() => move(1)} className="p-2 rounded-full hover:bg-purple-50" aria-label="Next month">
                <ChevronRight size={18} />
              </button>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <span className="text-ink/50">
                {monthTotal} event{monthTotal === 1 ? "" : "s"} · max {max} a day
              </span>
              <button onClick={goToday} className="px-3 py-1.5 rounded-full border border-purple-200 hover:bg-purple-50">
                Today
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 text-center text-[11px] uppercase tracking-wide text-ink/40 mb-1">
            {DAYS.map((d) => (
              <span key={d} className="py-1">
                {d}
              </span>
            ))}
          </div>

          {!data ? (
            <Spinner />
          ) : (
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: firstWeekday }, (_, i) => (
                <span key={`e${i}`} />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const day = iso(view.y, view.m, i + 1);
                const list = byDay[day] || [];
                const full = list.length >= max;
                const isSel = day === selected;
                const isToday = day === todayISO();
                return (
                  <button
                    key={day}
                    onClick={() => setSelected(day)}
                    className={`text-left rounded-xl border p-1.5 sm:p-2 min-h-[64px] sm:min-h-[92px] transition ${
                      isSel ? "border-purple-700 ring-2 ring-purple-100 bg-white" : "border-purple-50 hover:border-purple-200 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs sm:text-sm w-6 h-6 flex items-center justify-center rounded-full ${
                          isToday ? "bg-purple-700 text-white" : "text-ink/70"
                        }`}
                      >
                        {i + 1}
                      </span>
                      {list.length > 0 && (
                        <span
                          className={`text-[10px] sm:text-[11px] font-semibold px-1.5 rounded-full ${
                            full ? "bg-pink-100 text-pink-700" : "bg-purple-50 text-purple-800"
                          }`}
                        >
                          {list.length}
                          <span className="hidden sm:inline">{full ? " · full" : ""}</span>
                        </span>
                      )}
                    </div>
                    {/* Event names on bigger screens */}
                    <div className="hidden sm:block mt-1 space-y-0.5">
                      {list.slice(0, 2).map((e) => (
                        <p key={`${e.bookingId}-${e.title}`} className="text-[11px] leading-tight truncate text-ink/70">
                          {e.time ? <b className="font-medium">{timeLabel(e.time)} </b> : null}
                          {e.title}
                        </p>
                      ))}
                      {list.length > 2 && <p className="text-[11px] text-purple-700">+{list.length - 2} more</p>}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        {/* DAY SCHEDULE */}
        <Card className="p-5 xl:sticky xl:top-24">
          <p className="text-xs uppercase tracking-wide text-ink/40">Schedule</p>
          <h2 className="font-display text-xl text-purple-900 mt-1">{longDate(selected)}</h2>
          <p className={`text-sm mt-1 ${dayEvents.length >= max ? "text-pink-700" : "text-ink/50"}`}>
            {dayEvents.length === 0
              ? "No events on this day"
              : `${dayEvents.length} of ${max} event${max === 1 ? "" : "s"}${dayEvents.length >= max ? " · fully booked" : ""}`}
          </p>

          {selected >= todayISO() && (
            <button
              onClick={() => setAdding(true)}
              className="mt-3 text-sm font-medium text-purple-700 border border-purple-200 rounded-full px-4 py-1.5 hover:bg-purple-50"
            >
              + Add a phone booking on this day
            </button>
          )}

          <ol className="mt-4 space-y-4">
            {dayEvents.map((e) => {
              const staff = e.assigned.filter((a) => a.kind === "staff");
              const vehicles = e.assigned.filter((a) => a.kind === "vehicle");
              const items = e.assigned.filter((a) => a.kind === "item");
              return (
                <li key={`${e.bookingId}-${e.title}`} className="border-l-4 border-purple-700 pl-4">
                  <p className="text-sm font-semibold text-purple-800">{e.time ? timeLabel(e.time) : "Time not set"}</p>
                  <p className="font-medium text-ink">
                    {e.title} <span className="text-ink/40 font-normal">· {e.eventType}</span>
                  </p>
                  {e.design && <p className="text-xs text-ink/50">Design: {e.design}</p>}
                  <dl className="text-sm grid grid-cols-[4.5rem_1fr] gap-x-2 gap-y-0.5 mt-2">
                    <dt className="text-ink/40">Venue</dt>
                    <dd className="text-ink/80">{e.venue}</dd>
                    <dt className="text-ink/40">Customer</dt>
                    <dd className="text-ink/80">
                      {e.name} ·{" "}
                      <a href={`tel:+91${e.contact}`} className="text-purple-700 hover:underline">
                        +91 {e.contact}
                      </a>
                    </dd>
                    <dt className="text-ink/40">Guests</dt>
                    <dd className="text-ink/80">{e.guests}</dd>
                    <dt className="text-ink/40">Payment</dt>
                    <dd className="text-ink/80">{payText(e)}</dd>
                    <dt className="text-ink/40">Team</dt>
                    <dd className="text-ink/80">
                      {staff.length || vehicles.length || items.length ? (
                        <>
                          {staff.map((a) => a.name).join(", ")}
                          {vehicles.length ? `${staff.length ? " · " : ""}${vehicles.map((a) => a.name).join(", ")}` : ""}
                          {items.length ? (
                            <span className="block text-xs text-ink/50">{items.map((a) => `${a.qty} ${a.unit || ""} ${a.name}`).join(", ")}</span>
                          ) : null}
                        </>
                      ) : (
                        <Link to="/admin/inventory" className="text-gold-700 hover:underline">
                          Nobody assigned yet — assign in Inventory
                        </Link>
                      )}
                    </dd>
                  </dl>
                  <p className="text-xs text-ink/40 mt-1">Booking #{e.bookingId}</p>
                </li>
              );
            })}
          </ol>
        </Card>
      </div>

      {adding && <AddBooking initialDate={selected} onClose={() => setAdding(false)} onSaved={() => setReloadKey((k) => k + 1)} />}
    </div>
  );
}
