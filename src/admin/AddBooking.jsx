import { useState } from "react";
import { toast } from "../utils/toast";
import { Modal, Field, inputCls, PrimaryButton, rupees, todayISO, send } from "./ui";
import { EVENTS, TIME_SLOTS, timeLabel } from "../data/events";
import RecordPayment from "./RecordPayment";

// ✅ Add a booking taken by phone or in person — so the calendar and the "events per day" limit know about it,
// and nobody can book the same slot online. The customer doesn't need an account.
const CUSTOM = "__custom__";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;

const Toggle = ({ options, value, onChange }) => (
  <div className="inline-flex rounded-full bg-purple-50 p-1">
    {options.map((o) => (
      <button
        key={o}
        type="button"
        onClick={() => onChange(o)}
        className={`px-4 py-1.5 rounded-full text-sm transition ${value === o ? "bg-white shadow text-purple-800 font-medium" : "text-gray-500"}`}
      >
        {o}
      </button>
    ))}
  </div>
);

const TimeSelect = ({ value, onChange }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} className={inputCls}>
    <option value="">Start time</option>
    {TIME_SLOTS.map((t) => (
      <option key={t} value={t}>
        {timeLabel(t)}
      </option>
    ))}
  </select>
);

export default function AddBooking({ onClose, onSaved, initialDate = "" }) {
  const [f, setF] = useState({
    source: "Phone",
    name: "",
    contact: "",
    email: "",
    eventType: "",
    package: "",
    price: "",
    description: "",
    date: initialDate,
    time: "",
    venue: "",
    guests: "",
    paymentMethod: "Cash",
    note: "",
  });
  const [parts, setParts] = useState({}); // wedding functions: { [name]: { date, time } }
  const [busy, setBusy] = useState(false);
  const [full, setFull] = useState(""); // "date is fully booked" warning → add anyway?
  const [saved, setSaved] = useState(null);
  const [paying, setPaying] = useState(false);

  const set = (k, v) => {
    setF((x) => ({ ...x, [k]: v }));
    setFull("");
  };
  const event = EVENTS.find((e) => e.name === f.eventType);
  const custom = f.package === CUSTOM;
  const multi = !!event?.multi && !custom;
  const chosen = event?.packages.find((p) => p.name === f.package);
  const picked = Object.entries(parts).filter(([, v]) => v);
  const total = custom
    ? Number(f.price) || 0
    : multi
    ? picked.reduce((n, [name]) => n + (event.packages.find((p) => p.name === name)?.price || 0), 0)
    : chosen?.price || 0;

  const togglePart = (name) =>
    setParts((p) => ({ ...p, [name]: p[name] ? null : { date: f.date || "", time: "" } }));
  const setPart = (name, k, v) => {
    setParts((p) => ({ ...p, [name]: { ...p[name], [k]: v } }));
    setFull("");
  };

  const check = () => {
    if (f.name.trim().length < 2) return "Enter the customer's name";
    if (!/^[6-9]\d{9}$/.test(f.contact)) return "Enter a valid 10-digit mobile number";
    if (f.email && !EMAIL_RE.test(f.email)) return "That email doesn't look right — leave it empty if they don't have one";
    if (!event) return "Choose the event";
    if (!f.package) return event.multi ? "Choose the booking type" : "Choose the package";
    if (multi) {
      if (!picked.length) return "Tick at least one function";
      for (const [name, v] of picked) if (!v.date || !v.time) return `Choose the date and time for ${name}`;
    } else {
      if (!f.package) return "Choose the package";
      if (custom && !(Number(f.price) >= 1000)) return "Enter the agreed price (at least ₹1,000)";
      if (custom && f.description.trim().length < 5) return "Describe the decoration in a few words";
      if (!f.date) return "Choose the date";
      if (!f.time) return "Choose the start time";
    }
    if (f.venue.trim().length < 3) return "Enter the venue";
    if (!(Number(f.guests) > 0)) return "Enter the number of guests";
    return "";
  };

  const save = async (override = false) => {
    const problem = check();
    if (problem) return toast.error(problem);
    setBusy(true);
    try {
      const body = {
        ...f,
        mode: custom ? "custom" : "package",
        package: custom ? "" : f.package,
        guests: Number(f.guests),
        price: Number(f.price) || undefined,
        parts: multi ? picked.map(([name, v]) => ({ name, ...v })) : undefined,
        override,
      };
      const data = await send("POST", "/bookings/admin", body);
      setSaved(data.booking);
      onSaved?.();
    } catch (err) {
      if (err.status === 409) setFull(err.message);
      else toast.error("Couldn't add the booking", err.message);
    } finally {
      setBusy(false);
    }
  };

  if (paying && saved) {
    return <RecordPayment booking={saved} onClose={onClose} onSaved={onSaved} />;
  }

  if (saved) {
    return (
      <Modal title="Booking added" onClose={onClose}>
        <p className="text-gray-700">
          <b>#{saved.id}</b> · {saved.name}'s {saved.eventType} is in your bookings and calendar. That slot can no longer be booked
          online.
        </p>
        <p className="text-sm text-gray-500 mt-2">
          {saved.email ? `A confirmation email was sent to ${saved.email}.` : "No email was given, so no confirmation was sent."}
        </p>
        <div className="flex flex-wrap justify-end gap-3 mt-6">
          <button onClick={onClose} className="px-4 py-2.5 rounded-full border text-sm">
            Done
          </button>
          <PrimaryButton onClick={() => setPaying(true)}>Record advance received</PrimaryButton>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Add a booking" onClose={onClose} wide>
      <div className="space-y-4">
        <p className="text-sm text-gray-500">
          For bookings taken by phone or in person. They appear in Bookings and the Calendar and count towards your daily limit.
        </p>

        <Field label="How did they book?">
          <Toggle options={["Phone", "In person"]} value={f.source} onChange={(v) => set("source", v)} />
        </Field>

        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Customer name">
            <input value={f.name} maxLength={60} onChange={(e) => set("name", e.target.value)} className={inputCls} />
          </Field>
          <Field label="Mobile number">
            <input
              value={f.contact}
              inputMode="numeric"
              onChange={(e) => set("contact", e.target.value.replace(/\D/g, "").slice(0, 10))}
              className={inputCls}
            />
          </Field>
        </div>
        <Field label="Email (optional)" hint="If given, they get a confirmation email, and can see the booking if they have an account.">
          <input type="email" value={f.email} onChange={(e) => set("email", e.target.value.trim())} className={inputCls} />
        </Field>

        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Event">
            <select
              value={f.eventType}
              onChange={(e) => {
                set("eventType", e.target.value);
                set("package", "");
                setParts({});
              }}
              className={inputCls}
            >
              <option value="">Choose the event</option>
              {EVENTS.map((e) => (
                <option key={e.name}>{e.name}</option>
              ))}
            </select>
          </Field>
          {event && (
            <Field label={event.multi ? "Booking type" : "Package"}>
              <select value={f.package} onChange={(e) => set("package", e.target.value)} className={inputCls}>
                <option value="">{event.multi ? "Choose" : "Choose the package"}</option>
                {event.multi ? (
                  <option value="__functions__">Functions from the price list</option>
                ) : (
                  event.packages.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name} — {rupees(p.price)}
                    </option>
                  ))
                )}
                <option value={CUSTOM}>Custom decoration (agreed price)</option>
              </select>
            </Field>
          )}
        </div>

        {/* Wedding: tick the functions, each with its own date and time */}
        {multi && f.package === "__functions__" && (
          <div className="rounded-xl border border-purple-100 divide-y divide-purple-50">
            {event.packages.map((p) => (
              <div key={p.name} className="p-3">
                <label className="flex items-center gap-3 text-sm cursor-pointer">
                  <input type="checkbox" checked={!!parts[p.name]} onChange={() => togglePart(p.name)} className="accent-purple-700 w-4 h-4" />
                  <span className="flex-1">{p.name}</span>
                  <span className="text-gray-500">{rupees(p.price)}</span>
                </label>
                {parts[p.name] && (
                  <div className="grid grid-cols-2 gap-3 mt-2 pl-7">
                    <input
                      type="date"
                      min={todayISO()}
                      value={parts[p.name].date}
                      onChange={(e) => setPart(p.name, "date", e.target.value)}
                      className={inputCls}
                    />
                    <TimeSelect value={parts[p.name].time} onChange={(v) => setPart(p.name, "time", v)} />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {custom && (
          <div className="grid sm:grid-cols-[10rem_1fr] gap-4">
            <Field label="Agreed price (₹)">
              <input type="number" min="1000" value={f.price} onChange={(e) => set("price", e.target.value)} className={inputCls} />
            </Field>
            <Field label="What they want">
              <input
                value={f.description}
                maxLength={300}
                onChange={(e) => set("description", e.target.value)}
                placeholder="e.g. Yellow and white flower stage, entrance arch"
                className={inputCls}
              />
            </Field>
          </div>
        )}

        {event && !(multi && f.package === "__functions__") && f.package && (
          <div className="grid grid-cols-2 gap-4">
            <Field label="Date">
              <input type="date" min={todayISO()} value={f.date} onChange={(e) => set("date", e.target.value)} className={inputCls} />
            </Field>
            <Field label="Start time">
              <TimeSelect value={f.time} onChange={(v) => set("time", v)} />
            </Field>
          </div>
        )}

        <div className="grid sm:grid-cols-[1fr_8rem] gap-4">
          <Field label="Venue">
            <input value={f.venue} maxLength={200} onChange={(e) => set("venue", e.target.value)} className={inputCls} />
          </Field>
          <Field label="Guests">
            <input type="number" min="1" value={f.guests} onChange={(e) => set("guests", e.target.value)} className={inputCls} />
          </Field>
        </div>

        <Field label="They will pay by">
          <Toggle options={["Cash", "UPI"]} value={f.paymentMethod} onChange={(v) => set("paymentMethod", v)} />
        </Field>

        <Field label="Note for yourself (optional)" hint="Only you see this — not the customer.">
          <input value={f.note} maxLength={300} onChange={(e) => set("note", e.target.value)} className={inputCls} />
        </Field>

        {full && (
          <div className="bg-[#fff4d6] text-[#8a6200] rounded-xl p-3 text-sm">
            {full} Do you want to add it anyway?
            <div className="flex gap-3 mt-2">
              <button onClick={() => save(true)} disabled={busy} className="px-4 py-1.5 rounded-full bg-[#c58c00] text-white text-sm disabled:opacity-50">
                Add anyway
              </button>
              <button onClick={() => setFull("")} className="px-4 py-1.5 rounded-full border border-[#c58c00]/40 text-sm">
                Change the date
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t">
          <p className="text-sm text-gray-500">
            Total <b className="text-purple-900 text-base">{rupees(total)}</b>
          </p>
          <div className="flex gap-3">
            <button onClick={onClose} className="px-4 py-2.5 rounded-full border text-sm">
              Cancel
            </button>
            <PrimaryButton onClick={() => save(false)} disabled={busy || !!full}>
              {busy ? "Saving..." : "Add booking"}
            </PrimaryButton>
          </div>
        </div>
      </div>
    </Modal>
  );
}
