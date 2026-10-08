import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "../utils/toast";
import Sidebar from "../components/Sidebar";
import BookingTimeline from "../components/BookingTimeline";
import DatePicker from "../components/DatePicker";
import { Pencil, XCircle, Smartphone, Banknote, X, Lock } from "lucide-react";
import { optionsForBooking, statusLabel, advanceAmount, quoteReplyBy } from "../data/paymentRules";
import { designImage, bookingDesign } from "../data/designImages";
import { findEvent, bookingParts, lastEventDate, TIME_SLOTS, timeLabel } from "../data/events";

import { API, authFetch } from "../api";

const getAmount = (pkg) => {
  const match = pkg?.match(/₹([\d,]+)/);
  return match ? parseInt(match[1].replace(/,/g, "")) : 0;
};
const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const niceDate = (d) =>
  d ? new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";

const tomorrow = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const niceDateTime = (v) =>
  v ? new Date(v).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";

// Small pop-up window
function Popup({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl shadow-xl max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b">
          <h3 className="font-display text-xl text-purple-900">{title}</h3>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600" aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

// ✏️ Edit a booking (within 2 days of booking): contact person, date(s), venue, guests
// locked = the 2 days are over → only the UPI / cash choice can still be changed
function EditBooking({ booking, onClose, onSaved, locked = false }) {
  const parts = bookingParts(booking);
  const [f, setF] = useState({
    name: booking.name,
    contact: booking.contact,
    venue: booking.venue,
    guests: String(booking.guests),
    date: booking.date,
    time: booking.eventTime || "",
    parts: parts ? parts.map((p) => ({ name: p.name, date: p.date, time: p.time || "" })) : null,
    paymentMethod: booking.paymentMethod === "Cash" ? "Cash" : "UPI",
  });
  const forOther = !!booking.bookedBy; // booked for someone else → their name / number can be changed
  // UPI ↔ cash can be changed until it is fully paid (and not while a UPI payment is being checked)
  const canSwitch = booking.paymentStatus !== "Paid" && !(Number(booking.pendingAmount) > 0);
  const [saving, setSaving] = useState(false);
  const [full, setFull] = useState([]); // fully booked dates (this booking's own dates don't count)
  useEffect(() => {
    fetch(`${API}/bookings/availability?exclude=${booking.id}`)
      .then((r) => r.json())
      .then((d) => Array.isArray(d.full) && setFull(d.full))
      .catch(() => {});
  }, [booking.id]);
  const input = "w-full border rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-purple-200";
  const TimeSelect = ({ value, onChange, label, small = false }) => (
    <select
      value={value || ""}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className={`border rounded-xl bg-white text-sm ${small ? "px-2 py-2" : "w-full px-4 py-3"}`}
    >
      <option value="">Time</option>
      {TIME_SLOTS.map((t) => (
        <option key={t} value={t}>
          {timeLabel(t)}
        </option>
      ))}
    </select>
  );

  const save = async () => {
    const methodChanged = f.paymentMethod !== (booking.paymentMethod === "Cash" ? "Cash" : "UPI");
    if (locked && !methodChanged) {
      toast.info("No changes to save");
      return;
    }
    setSaving(true);
    try {
      // After the 2 days only the payment method can change (its own route)
      const res = locked
        ? await authFetch(`${API}/bookings/${booking.id}/payment-method`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ method: f.paymentMethod }),
          })
        : await authFetch(`${API}/bookings/${booking.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...f, guests: Number(f.guests) }),
          });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      // Switched to UPI and there's something to pay now → straight to the payment page (like real sites)
      const toUpi = f.paymentMethod === "UPI" && booking.paymentMethod !== "UPI";
      const payNow = toUpi && optionsForBooking({ ...booking, paymentMethod: "UPI" }).length > 0;
      toast.success(
        toUpi
          ? payNow
            ? "Payment method updated. Taking you to the payment page"
            : "Payment method updated. You'll pay by UPI"
          : locked
          ? "Payment method updated. You'll pay in cash"
          : "Booking updated. Dhumal Decorator has been informed"
      );
      onSaved(payNow);
    } catch (err) {
      toast.error("Couldn't save your changes", err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Popup title={locked ? `Change payment · booking #${booking.id}` : `Edit booking #${booking.id}`} onClose={onClose}>
      {locked ? (
        <p className="text-sm bg-gold-100/70 text-gold-700 rounded-xl p-3 mb-4">
          {booking.source
            ? "This booking was made with Dhumal Decorator directly — for the date, venue or guests, please call or WhatsApp him."
            : `Date, venue and guests could be changed for 2 days after booking (until ${niceDateTime(booking.changeUntil)}) — for those, please contact Dhumal Decorator.`}{" "}
          You can still choose how you'll pay.
        </p>
      ) : (
        <p className="text-sm text-gray-500 mb-4">
          {booking.eventType} · {booking.package.split(" - ")[0]}. To change the package or design, cancel and book again.
        </p>
      )}
      <div className="space-y-3">
        {locked ? (
          <div className="bg-gray-50 rounded-xl px-4 py-3 text-sm text-gray-600 space-y-1">
            <p className="flex items-center gap-2">
              <Lock size={14} className="text-gray-400 shrink-0" /> {booking.eventType} · {booking.package.split(" - ")[0]}
            </p>
            <p>
              {niceDate(booking.date)}
              {booking.eventTime && !parts ? `, ${timeLabel(booking.eventTime)}` : ""}
              {parts && lastEventDate(booking) !== booking.date ? ` – ${niceDate(lastEventDate(booking))}` : ""} · {booking.venue} · {" "}
              {booking.guests}
            </p>
          </div>
        ) : (
        <>
        {forOther ? (
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="text-xs text-gray-500">
              Contact name
              <input
                value={f.name}
                onChange={(e) => setF({ ...f, name: e.target.value.replace(/[^a-zA-Z .'-]/g, "").slice(0, 60) })}
                className={`${input} mt-1`}
              />
            </label>
            <label className="text-xs text-gray-500">
              Mobile number
              <input
                value={f.contact}
                inputMode="numeric"
                onChange={(e) => setF({ ...f, contact: e.target.value.replace(/\D/g, "").slice(0, 10) })}
                className={`${input} mt-1`}
              />
            </label>
          </div>
        ) : (
          <div className="bg-gray-50 rounded-xl px-4 py-3 text-sm text-gray-600 flex items-center gap-2">
            <Lock size={14} className="text-gray-400 shrink-0" />
            {booking.name} · +91 {booking.contact} — from your account (change it in My Profile)
          </div>
        )}

        {f.parts ? (
          <div className="space-y-2">
            <p className="text-xs text-gray-500">Function dates</p>
            {f.parts.map((p) => (
              <div key={p.name} className="flex items-center justify-between gap-3 border rounded-xl px-3 py-2">
                <span className="text-sm text-gray-700">{p.name}</span>
                <div className="flex items-center gap-2">
                  <div className="w-40">
                    <DatePicker
                      compact
                      value={p.date}
                      min={tomorrow()}
                      full={full}
                      ariaLabel={`Date for ${p.name}`}
                      onChange={(iso) => setF({ ...f, parts: f.parts.map((x) => (x.name === p.name ? { ...x, date: iso } : x)) })}
                    />
                  </div>
                  <TimeSelect
                    small
                    label={`Time for ${p.name}`}
                    value={p.time}
                    onChange={(t) => setF({ ...f, parts: f.parts.map((x) => (x.name === p.name ? { ...x, time: t } : x)) })}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-[1fr_9rem] gap-3">
            <div>
              <p className="text-xs text-gray-500 mb-1">Event date</p>
              <DatePicker value={f.date} min={tomorrow()} full={full} ariaLabel="Event date" onChange={(iso) => setF({ ...f, date: iso })} />
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-1">Start time</p>
              <TimeSelect label="Start time" value={f.time} onChange={(t) => setF({ ...f, time: t })} />
            </div>
          </div>
        )}

        <div className="grid sm:grid-cols-3 gap-3">
          <label className="text-xs text-gray-500 sm:col-span-2">
            Venue
            <input value={f.venue} maxLength={200} onChange={(e) => setF({ ...f, venue: e.target.value })} className={`${input} mt-1`} />
          </label>
          <label className="text-xs text-gray-500">
            Guests
            <input
              value={f.guests}
              inputMode="numeric"
              onChange={(e) => setF({ ...f, guests: e.target.value.replace(/\D/g, "").slice(0, 6) })}
              className={`${input} mt-1`}
            />
          </label>
        </div>
        </>
        )}

        <div>
          <p className="text-xs text-gray-500 mb-1">How will you pay?</p>
          <div className="grid grid-cols-2 gap-3">
            {[
              ["UPI", <Smartphone size={16} key="u" />, "Pay by UPI"],
              ["Cash", <Banknote size={16} key="c" />, "Pay in cash"],
            ].map(([value, icon, label]) => (
              <button
                type="button"
                key={value}
                disabled={!canSwitch}
                onClick={() => setF({ ...f, paymentMethod: value })}
                className={`flex items-center justify-center gap-2 border rounded-xl py-3 text-sm transition disabled:opacity-50 disabled:cursor-not-allowed ${
                  f.paymentMethod === value ? "border-purple-500 bg-purple-50 text-purple-800 font-medium" : "hover:border-purple-300 text-gray-600"
                }`}
              >
                {icon} {label}
              </button>
            ))}
          </div>
          {!canSwitch && (
            <p className="text-[11px] text-gray-400 mt-1">
              {booking.paymentStatus === "Paid" ? "Already fully paid." : "Your UPI payment is being checked — you can change this after it's confirmed."}
            </p>
          )}
        </div>
      </div>
      <div className="flex gap-3 mt-6">
        <button onClick={onClose} className="flex-1 border rounded-full py-2.5 text-sm">
          Close
        </button>
        <button onClick={save} disabled={saving} className="flex-1 bg-purple-700 text-white rounded-full py-2.5 text-sm disabled:opacity-60">
          {saving ? "Saving..." : locked ? "Save payment choice" : "Save changes"}
        </button>
      </div>
    </Popup>
  );
}

// ❌ Cancel a booking (within 2 days of booking)
function CancelBooking({ booking, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const paid = Number(booking.paidAmount || 0) + Number(booking.pendingAmount || 0);

  const cancel = async () => {
    setBusy(true);
    try {
      const res = await authFetch(`${API}/bookings/${booking.id}/cancel`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success("Booking cancelled", "A confirmation has been emailed to you");
      onDone();
    } catch (err) {
      toast.error("Couldn't cancel the booking", err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Popup title={`Cancel booking #${booking.id}?`} onClose={onClose}>
      <p className="text-sm text-gray-600">
        Your {booking.eventType} on {niceDate(booking.date)} will be cancelled and Dhumal Decorator will be informed.
      </p>
      {paid > 0 && (
        <p className="text-sm bg-gold-100/70 text-gold-700 rounded-xl p-3 mt-3">
          You have paid {rupees(paid)}. It will be refunded as per our{" "}
          <a href="/policy/refund" target="_blank" rel="noreferrer" className="underline">
            Cancellation & Refund Policy
          </a>
          .
        </p>
      )}
      <label className="block text-xs text-gray-500 mt-4">
        Reason (optional)
        <input
          value={reason}
          maxLength={200}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Date changed, event postponed"
          className="w-full border rounded-xl px-4 py-3 text-sm mt-1 outline-none focus:ring-2 focus:ring-purple-200"
        />
      </label>
      <div className="flex gap-3 mt-6">
        <button onClick={onClose} className="flex-1 border rounded-full py-2.5 text-sm">
          Keep booking
        </button>
        <button onClick={cancel} disabled={busy} className="flex-1 bg-pink-700 text-white rounded-full py-2.5 text-sm disabled:opacity-60">
          {busy ? "Cancelling..." : "Cancel booking"}
        </button>
      </div>
    </Popup>
  );
}

const BADGE = {
  Paid: "bg-green-100 text-green-700",
  "Advance Paid": "bg-blue-100 text-blue-700",
  "Advance Part Paid": "bg-yellow-100 text-yellow-700",
  "Payment received": "bg-blue-100 text-blue-700",
  Cancelled: "bg-gray-200 text-gray-600",
  "Pay at Venue": "bg-orange-100 text-orange-600",
  "Payment Pending": "bg-yellow-100 text-yellow-700",
  "Awaiting Quote": "bg-gray-100 text-gray-600",
  "Quote Ready": "bg-purple-100 text-purple-700",
  "Quote Declined": "bg-red-100 text-red-600",
  "Request Declined": "bg-red-100 text-red-600",
  "Request Expired": "bg-gray-200 text-gray-600",
  "Changes Requested": "bg-gold-100 text-gold-700",
};

export default function Payments() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [answering, setAnswering] = useState(null);
  const [tab, setTab] = useState("upcoming"); // upcoming | past | cancelled
  const [historyOpen, setHistoryOpen] = useState(null);
  const [editing, setEditing] = useState(null);
  const [cancelling, setCancelling] = useState(null);

  // ✅ Booking history like real websites: upcoming, past (event over) and cancelled
  const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const groupOf = (b) =>
    b.status === "Cancelled" || b.quoteStatus === "Declined" ? "cancelled" : lastEventDate(b) < today ? "past" : "upcoming";
  const counts = { upcoming: 0, past: 0, cancelled: 0 };
  bookings.forEach((b) => counts[groupOf(b)]++);
  const shownBookings = bookings.filter((b) => groupOf(b) === tab);
  const navigate = useNavigate();

  const user = JSON.parse(localStorage.getItem("user"));

  const load = () =>
    authFetch(`${API}/bookings/mine`)
      .then((res) => res.json())
      .then((data) => {
        setBookings(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));

  useEffect(() => {
    if (user) load();
  }, []);

  // Customer answers the decorator's quote for a custom theme: accept / ask for changes / decline
  const [changesFor, setChangesFor] = useState(null); // booking id whose "Ask for changes" box is open
  const [changesText, setChangesText] = useState("");
  const answerQuote = async (booking, action) => {
    if (action === "decline" && !window.confirm("Decline this quote? You can book another package afterwards.")) return;
    if (action === "changes" && changesText.trim().length < 10) {
      toast.error("Please write what you'd like changed (at least 10 characters)");
      return;
    }
    setAnswering(booking.id);
    try {
      const res = await authFetch(`${API}/bookings/${booking.id}/quote-response`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, message: action === "changes" ? changesText.trim() : "" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (action === "accept" && booking.paymentMethod !== "Cash") {
        toast.success("Quote accepted. Pay the 50% advance to confirm.");
        navigate(`/checkout/${booking.id}`);
      } else {
        toast.success(
          action === "accept" ? "Quote accepted" : action === "changes" ? "Sent to Dhumal Decorator. You'll get a new quote by email." : "Quote declined"
        );
        setChangesFor(null);
        setChangesText("");
        load();
      }
    } catch (err) {
      toast.error(err.message || "Something went wrong");
    } finally {
      setAnswering(null);
    }
  };

  const renderAction = (booking, total, paid) => {
    const due = Math.max(0, total - paid);
    const options = optionsForBooking(booking, total);
    const [option] = options;

    if (booking.status === "Cancelled") {
      return (
        <div className="bg-gray-50 text-gray-600 text-sm rounded-lg p-3 text-center">
          This booking was cancelled{booking.cancelReason ? ` — ${booking.cancelReason}` : ""}.
          {paid > 0 ? " Your refund is handled as per our Cancellation & Refund Policy." : ""}
        </div>
      );
    }

    if (booking.quoteStatus === "Requested") {
      return (
        <div className="bg-gray-50 text-gray-600 text-sm rounded-lg p-3 text-center">
          {booking.customerNote ? (
            <>
              Your change request was sent: <i>“{booking.customerNote}”</i>. Dhumal Decorator will email you a new quote.
            </>
          ) : (
            "Dhumal Decorator is reviewing your theme. You'll get the price quote by email."
          )}
          {quoteReplyBy(booking) && (
            <span className="block text-xs text-gray-400 mt-1">
              You'll hear back by {niceDateTime(quoteReplyBy(booking))}. If not, the request is closed and your date is released.
            </span>
          )}
        </div>
      );
    }

    if (booking.quoteStatus === "Quoted") {
      return (
        <div className="border border-purple-200 bg-purple-50 rounded-xl p-4">
          <p className="text-sm text-gray-600">Quote for your custom theme</p>
          <p className="text-2xl font-bold text-purple-700">{rupees(total)}</p>
          {booking.quoteNote && <p className="text-sm text-gray-600 mt-1 italic">“{booking.quoteNote}”</p>}
          <p className="text-xs text-gray-500 mt-2">
            {booking.paymentMethod === "Cash"
              ? "Payment: cash to Dhumal Decorator"
              : `Payment: ${rupees(advanceAmount(total))} advance by UPI now, rest after the event`}
          </p>
          {quoteReplyBy(booking) && (
            <p className="text-xs text-gold-700 mt-1">Please answer by {niceDateTime(quoteReplyBy(booking))} — after that the quote expires and your date is released.</p>
          )}
          {changesFor === booking.id ? (
            <div className="mt-3 space-y-2">
              <textarea
                value={changesText}
                onChange={(e) => setChangesText(e.target.value.slice(0, 500))}
                rows={3}
                autoFocus
                placeholder="e.g. Can you do it for ₹40,000 without the flower arch? Or use pink instead of red."
                className="w-full border rounded-lg p-3 text-sm bg-white outline-none focus:ring-2 focus:ring-purple-200"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => answerQuote(booking, "changes")}
                  disabled={answering === booking.id}
                  className="flex-1 bg-purple-600 hover:bg-purple-700 text-white py-2 rounded-lg text-sm disabled:opacity-60"
                >
                  Send to Dhumal Decorator
                </button>
                <button onClick={() => setChangesFor(null)} className="px-4 border border-gray-300 text-gray-600 rounded-lg text-sm">
                  Back
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex gap-2 mt-3">
                <button
                  onClick={() => answerQuote(booking, "accept")}
                  disabled={answering === booking.id}
                  className="flex-1 bg-purple-600 hover:bg-purple-700 text-white py-2 rounded-lg text-sm disabled:opacity-60"
                >
                  Accept quote
                </button>
                <button
                  onClick={() => {
                    setChangesFor(booking.id);
                    setChangesText("");
                  }}
                  disabled={answering === booking.id}
                  className="flex-1 border border-purple-300 text-purple-700 py-2 rounded-lg text-sm hover:bg-purple-50 disabled:opacity-60"
                >
                  Ask for changes
                </button>
              </div>
              <button
                onClick={() => answerQuote(booking, "decline")}
                disabled={answering === booking.id}
                className="w-full mt-2 text-xs text-gray-500 hover:text-pink-700 hover:underline"
              >
                Not interested — decline this quote
              </button>
            </>
          )}
        </div>
      );
    }

    if (booking.quoteStatus === "Declined") {
      return (
        <div className="flex flex-col gap-2">
          {booking.cancelledBy === "system" && (
            <div className="bg-gray-50 text-gray-600 text-sm rounded-lg p-3 text-center">
              {booking.cancelReason === "Quote not answered in time"
                ? "This quote expired because it wasn't answered in time. Send a new request if you'd still like this theme."
                : "Sorry — Dhumal Decorator couldn't reply in time, so this request expired. Please call us or send it again."}
            </div>
          )}
          {booking.cancelledBy === "admin" && (
            <div className="bg-gray-50 text-gray-600 text-sm rounded-lg p-3 text-center">
              Dhumal Decorator can't take this theme{booking.cancelReason ? `: ${booking.cancelReason}` : "."}
            </div>
          )}
          <button onClick={() => navigate("/packages")} className="w-full border border-purple-600 text-purple-600 py-2 rounded-lg">
            Browse packages
          </button>
        </div>
      );
    }

    if (Number(booking.pendingAmount) > 0) {
      return (
        <div className="bg-blue-50 text-blue-700 text-sm rounded-lg p-3 text-center">
          Your UPI payment of {rupees(booking.pendingAmount)} is received. Dhumal Decorator will email your final receipt.
        </div>
      );
    }

    if (booking.paymentStatus === "Paid") {
      return (
        <button
          onClick={() => navigate(`/payment-success/${booking.id}`)}
          className="w-full bg-green-500 hover:bg-green-600 text-white py-2 rounded-lg"
        >
          Paid · View Receipt
        </button>
      );
    }

    if (booking.paymentMethod === "Cash") {
      return (
        <div className="bg-orange-50 text-orange-700 text-sm rounded-lg p-3 text-center">
          Pay {rupees(due)} in cash to Dhumal Decorator. Nothing to pay online.
        </div>
      );
    }

    if (option) {
      return (
        <div className="flex flex-col gap-2">
          <button
            onClick={() => navigate(`/checkout/${booking.id}`)}
            className="w-full bg-purple-600 hover:bg-purple-700 text-white py-2 rounded-lg"
          >
            {options.length > 1
              ? `Pay now · full ${rupees(option.amount)} or advance ${rupees(options[1].amount)}`
              : `${option.label} · ${rupees(option.amount)}`}
          </button>
          {paid > 0 && (
            <button onClick={() => navigate(`/payment-success/${booking.id}`)} className="text-sm text-purple-600 hover:underline">
              View receipt
            </button>
          )}
        </div>
      );
    }

    // Advance paid, event not over yet
    return (
      <div className="flex flex-col gap-2">
        <div className="bg-blue-50 text-blue-700 text-sm rounded-lg p-3 text-center">
          Balance {rupees(due)} can be paid from {niceDate(lastEventDate(booking))} (after your event).
        </div>
        <button onClick={() => navigate(`/payment-success/${booking.id}`)} className="text-sm text-purple-600 hover:underline">
          View advance receipt
        </button>
      </div>
    );
  };

  // Edit / cancel buttons: shown on every active upcoming booking, but only work within 2 days of booking
  // (after that they are greyed out — the server checks the 2 days too)
  const showChange = (b) => b.status !== "Cancelled" && b.quoteStatus !== "Declined" && groupOf(b) === "upcoming";
  const canChange = (b) => Number(b.canChange) === 1 && new Date(b.changeUntil) > new Date();
  // UPI ↔ cash: any time until it is fully paid (not while a UPI payment is waiting to be checked)
  const canSwitchPay = (b) => b.paymentStatus !== "Paid" && !(Number(b.pendingAmount) > 0);

  return (
    <div className="min-h-screen bg-ivory flex">
      <Sidebar active="payments" />

      <div className="flex-1 min-w-0 px-4 sm:px-8 pt-20 pb-10 lg:p-10">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-2">
          <h2 className="text-2xl font-semibold">My Bookings</h2>
          <button onClick={() => navigate("/my-payments")} className="text-sm text-purple-700 hover:underline">
            See all payments & receipts →
          </button>
        </div>
        <p className="text-sm text-gray-500 mb-5">
          Within 2 days of booking you can edit or cancel it yourself. You can switch between UPI and cash any time until it's paid.
        </p>

        <div className="flex flex-wrap gap-2 mb-6">
          {[
            ["upcoming", "Upcoming"],
            ["past", "Past"],
            ["cancelled", "Cancelled"],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition ${
                tab === key ? "bg-purple-700 text-white" : "bg-white border border-purple-100 text-ink/70 hover:border-purple-300"
              }`}
            >
              {label} ({counts[key]})
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center items-center h-64">
            <div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : shownBookings.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-gray-400">
            <p className="text-lg font-medium">
              {tab === "upcoming" ? "No upcoming bookings" : tab === "past" ? "No past bookings yet" : "No cancelled bookings"}
            </p>
            <p className="text-sm">{bookings.length ? "Check the other tabs" : "Your bookings will appear here"}</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            {shownBookings.map((booking) => {
              const total = getAmount(booking.package);
              const paid = Number(booking.paidAmount || 0);
              const status = statusLabel(booking);
              const parts = bookingParts(booking);
              const event = findEvent(booking.eventType);
              const partDesign = (p) => bookingDesign(event, p.design, p.designTitle);
              // Photo on the card: the chosen design (wedding: first function that has one)
              const design = parts ? parts.map(partDesign).find(Boolean) : bookingDesign(event, booking.design, booking.designTitle);
              const custom = booking.customTheme ? JSON.parse(booking.customTheme) : null;

              return (
                <div key={booking.id} className="rounded-2xl shadow-md bg-white overflow-hidden flex flex-col">
                  {design && (
                    <img src={designImage(design.file)} alt={design.title} className="w-full h-40 object-cover" />
                  )}

                  <div className="p-6 flex flex-col flex-1">
                    <div className="flex justify-between mb-2 gap-2">
                      <div>
                        <h3 className="font-semibold text-lg">{booking.eventType}</h3>
                        <p className="text-xs text-gray-400">Booking #{booking.id}</p>
                      </div>
                      <span className={`text-xs px-3 py-1 rounded-full h-fit whitespace-nowrap ${BADGE[status]}`}>{status}</span>
                    </div>

                    {/* Details as label / value rows (like order pages on real sites) */}
                    <dl className="text-sm grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-1.5 mb-4">
                      <dt className="text-gray-400">{parts ? "Functions" : "Package"}</dt>
                      <dd className="text-gray-700">
                        {parts ? (
                          <ul className="space-y-0.5">
                            {parts.map((p) => (
                              <li key={p.name}>
                                {p.name} · {niceDate(p.date)}
                                {p.time ? `, ${timeLabel(p.time)}` : ""}
                                {partDesign(p) ? <span className="text-gray-400"> · {partDesign(p).title}</span> : null}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <>
                            {booking.package.split(" - ")[0]}
                            {design ? <span className="text-gray-400"> · {design.title}</span> : null}
                          </>
                        )}
                      </dd>
                      {custom && (
                        <>
                          <dt className="text-gray-400">Your idea</dt>
                          <dd className="text-gray-700 line-clamp-2">{custom.description}</dd>
                        </>
                      )}
                      {!parts && (
                        <>
                          <dt className="text-gray-400">Date</dt>
                          <dd className="text-gray-700">
                            {niceDate(booking.date)}
                            {booking.eventTime ? `, ${timeLabel(booking.eventTime)}` : ""}
                          </dd>
                        </>
                      )}
                      <dt className="text-gray-400">Venue</dt>
                      <dd className="text-gray-700">{booking.venue}</dd>
                      <dt className="text-gray-400">{booking.bookedBy ? "Booked for" : "Contact"}</dt>
                      <dd className="text-gray-700">
                        {booking.name} · +91 {booking.contact}
                      </dd>
                      <dt className="text-gray-400">Payment</dt>
                      <dd className="text-gray-700">{booking.paymentMethod === "Cash" ? "Cash" : "UPI"}</dd>
                    </dl>

                    {total > 0 && !booking.quoteStatus?.match(/Requested|Declined/) && (
                      <div className="mb-4">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Paid {rupees(paid)} of {rupees(total)}</span>
                          {paid > 0 && paid < total && <span className="text-blue-700 font-medium">{rupees(total - paid)} due</span>}
                        </div>
                        <div className="h-2 bg-gray-100 rounded-full mt-1 overflow-hidden">
                          <div
                            className={`h-2 rounded-full ${paid >= total ? "bg-green-500" : "bg-blue-500"}`}
                            style={{ width: `${Math.min(100, (paid / total) * 100)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="mt-auto">{renderAction(booking, total, paid)}</div>

                    {showChange(booking) && (
                      <div className="mt-3 pt-3 border-t border-dashed">
                        <div className="flex gap-2">
                          <button
                            onClick={() => setEditing(booking)}
                            disabled={!canChange(booking) && !canSwitchPay(booking)}
                            className="flex-1 flex items-center justify-center gap-1.5 border border-purple-200 text-purple-800 rounded-full py-2 text-sm hover:bg-purple-50 disabled:border-gray-200 disabled:text-gray-400 disabled:bg-gray-50 disabled:cursor-not-allowed"
                          >
                            <Pencil size={14} /> {canChange(booking) ? "Edit" : "Change payment"}
                          </button>
                          <button
                            onClick={() => setCancelling(booking)}
                            disabled={!canChange(booking)}
                            className="flex-1 flex items-center justify-center gap-1.5 border border-pink-200 text-pink-700 rounded-full py-2 text-sm hover:bg-pink-50 disabled:border-gray-200 disabled:text-gray-400 disabled:bg-gray-50 disabled:cursor-not-allowed"
                          >
                            <XCircle size={14} /> Cancel
                          </button>
                        </div>
                        <p className="text-[11px] text-gray-400 text-center mt-1.5">
                          {booking.source
                            ? "Booked with Dhumal Decorator directly — call or WhatsApp him for any changes. You can still switch between UPI and cash until it's paid."
                            : canChange(booking)
                            ? `You can edit or cancel until ${niceDateTime(booking.changeUntil)} · UPI or cash can be changed until it's paid`
                            : canSwitchPay(booking)
                            ? `Editing and cancelling closed on ${niceDateTime(booking.changeUntil)} — you can still switch between UPI and cash until it's paid.`
                            : `Edit and cancel were open for 2 days after booking (until ${niceDateTime(booking.changeUntil)}). For changes, please contact Dhumal Decorator.`}
                        </p>
                      </div>
                    )}

                    <button
                      onClick={() => setHistoryOpen(historyOpen === booking.id ? null : booking.id)}
                      className="mt-3 text-sm text-purple-700 hover:underline self-start"
                    >
                      {historyOpen === booking.id ? "Hide history" : "View history"}
                    </button>
                    {historyOpen === booking.id && (
                      <div className="mt-3 bg-ivory rounded-xl p-3">
                        <BookingTimeline bookingId={booking.id} />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {editing && (
        <EditBooking
          booking={editing}
          locked={!canChange(editing)}
          onClose={() => setEditing(null)}
          onSaved={(payNow) => {
            const id = editing.id;
            setEditing(null);
            if (payNow) navigate(`/checkout/${id}`);
            else load();
          }}
        />
      )}
      {cancelling && (
        <CancelBooking
          booking={cancelling}
          onClose={() => setCancelling(null)}
          onDone={() => {
            setCancelling(null);
            load();
          }}
        />
      )}
    </div>
  );
}
