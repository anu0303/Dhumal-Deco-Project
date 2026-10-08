import { useEffect, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";

// ✅ Date field like real booking websites: type the date (DD/MM/YYYY) OR pick it from a calendar.
// value / min / onChange use "YYYY-MM-DD" (the format saved in the database).

const pad = (n) => String(n).padStart(2, "0");
const toISO = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`; // m = 0-11
const toText = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "");
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

// "25/12/2026" -> "2026-12-25" (null if not a real date)
const parseText = (text) => {
  const m = text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  const date = new Date(y, mo, d);
  return date.getFullYear() === y && date.getMonth() === mo && date.getDate() === d ? toISO(y, mo, d) : null;
};

// full = dates that are fully booked (greyed out and crossed, can't be chosen), e.g. ["2026-12-20"]
export default function DatePicker({ value, onChange, min, ariaLabel = "Date", placeholder = "DD/MM/YYYY", compact = false, full = [] }) {
  const fullSet = new Set(full);
  const [text, setText] = useState(toText(value));
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const start = value || min || toISO(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
  const [view, setView] = useState({ y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) - 1 });
  const box = useRef(null);

  // Keep the text in sync when the date is changed from outside (e.g. "Clear")
  useEffect(() => {
    if (value !== parseText(text)) setText(toText(value));
  }, [value]);

  // Close the calendar when clicking outside it or pressing Esc
  useEffect(() => {
    if (!open) return;
    const close = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const pick = (iso) => {
    setText(toText(iso));
    setError("");
    onChange(iso);
    setOpen(false);
  };

  // Typing: digits only, slashes are added automatically (25122026 -> 25/12/2026)
  const type = (raw) => {
    const digits = raw.replace(/\D/g, "").slice(0, 8);
    const t = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)].filter(Boolean).join("/");
    setText(t);

    if (digits.length < 8) {
      setError("");
      if (value) onChange("");
      return;
    }
    const iso = parseText(t);
    if (!iso) {
      setError("This date doesn't exist");
      onChange("");
    } else if (min && iso < min) {
      setError(`Choose a date from ${toText(min)}`);
      onChange("");
    } else if (fullSet.has(iso)) {
      setError("Sorry, this date is fully booked — please choose another");
      onChange("");
    } else {
      setError("");
      onChange(iso);
      setView({ y: Number(iso.slice(0, 4)), m: Number(iso.slice(5, 7)) - 1 });
    }
  };

  const openCalendar = () => {
    const s = value || min;
    if (s) setView({ y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)) - 1 });
    setOpen((o) => !o);
  };

  const move = (step) =>
    setView(({ y, m }) => {
      const d = new Date(y, m + step, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  const firstDay = new Date(view.y, view.m, 1).getDay();
  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
  const today = toISO(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
  const canGoBack = !min || toISO(view.y, view.m, 1) > min.slice(0, 8) + "01";

  return (
    <div ref={box} className="relative">
      <div className="relative">
        <input
          type="text"
          inputMode="numeric"
          value={text}
          onChange={(e) => type(e.target.value)}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className={`w-full border rounded-lg bg-white pr-10 ${compact ? "pl-3 py-2 text-sm" : "pl-3 py-3"} ${
            error ? "border-red-400" : !value ? "border-orange-300" : ""
          }`}
        />
        <button
          type="button"
          onClick={openCalendar}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-purple-600 hover:bg-purple-50"
          aria-label="Open calendar"
        >
          <Calendar size={compact ? 16 : 18} />
        </button>
      </div>
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}

      {open && (
        <div className="absolute z-30 mt-2 right-0 w-72 bg-white border rounded-2xl shadow-xl p-3">
          <div className="flex items-center justify-between mb-2">
            <button
              type="button"
              onClick={() => move(-1)}
              disabled={!canGoBack}
              className="p-1.5 rounded-full hover:bg-purple-50 disabled:opacity-30"
              aria-label="Previous month"
            >
              <ChevronLeft size={18} />
            </button>
            <p className="font-semibold text-gray-800 text-sm">
              {MONTHS[view.m]} {view.y}
            </p>
            <button type="button" onClick={() => move(1)} className="p-1.5 rounded-full hover:bg-purple-50" aria-label="Next month">
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="grid grid-cols-7 text-center text-[11px] text-gray-400 mb-1">
            {DAYS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: firstDay }, (_, i) => (
              <span key={`e${i}`} />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const iso = toISO(view.y, view.m, i + 1);
              const booked = fullSet.has(iso) && !(min && iso < min);
              const disabled = (min && iso < min) || booked;
              const selected = iso === value;
              return (
                <button
                  type="button"
                  key={iso}
                  disabled={disabled}
                  title={booked ? "Fully booked" : undefined}
                  onClick={() => pick(iso)}
                  className={`h-9 rounded-full text-sm transition ${
                    selected
                      ? "bg-purple-700 text-white font-semibold"
                      : booked
                      ? "text-pink-300 line-through bg-pink-50/60 cursor-not-allowed"
                      : disabled
                      ? "text-gray-300 cursor-not-allowed"
                      : iso === today
                      ? "ring-1 ring-purple-300 text-gray-800 hover:bg-purple-50"
                      : "text-gray-800 hover:bg-purple-50"
                  }`}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>

          {full.length > 0 && (
            <p className="text-[11px] text-pink-700 mt-2 text-center flex items-center justify-center gap-1.5">
              <span className="inline-block w-3 h-3 rounded-full bg-pink-50 border border-pink-200" /> Crossed-out dates are fully booked
            </p>
          )}
          <p className="text-[11px] text-gray-400 mt-1 text-center">You can also type the date, e.g. 25/12/2026</p>
        </div>
      )}
    </div>
  );
}
