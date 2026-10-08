import { useState } from "react";
import { toast } from "../utils/toast";
import { Modal, Field, inputCls, PrimaryButton, rupees, bookingDue, bookingTotal, send } from "./ui";

// ✅ Record money received — cash in hand, or straight into the UPI account (full or part).
// The customer gets a receipt email automatically.
export default function RecordPayment({ booking, bookings, onClose, onSaved }) {
  const choices = (bookings || []).filter((b) => b.status !== "Cancelled" && bookingDue(b) > 0 && (!b.quoteStatus || b.quoteStatus === "Accepted"));
  const [bookingId, setBookingId] = useState(booking?.id || choices[0]?.id || "");
  const selected = booking || choices.find((b) => String(b.id) === String(bookingId));
  const due = selected ? bookingDue(selected) : 0;
  const [form, setForm] = useState({ method: selected?.paymentMethod === "UPI" ? "UPI" : "Cash", amount: due || "", reference: "" });
  const [busy, setBusy] = useState(false);
  const [received, setReceived] = useState(false);
  const utrOk = form.method !== "UPI" || /^\d{12}$/.test(form.reference);

  const save = async (e) => {
    e.preventDefault();
    if (!selected) return toast.error("Choose a booking");
    setBusy(true);
    try {
      if (!utrOk) throw new Error("Enter the 12-digit UPI reference number (UTR)");
      if (!received) throw new Error("Tick the box to confirm you have received this money");
      const data = await send("POST", "/admin/payments", { bookingId: selected.id, ...form, amount: Number(form.amount), confirmed: true });
      toast.success("Payment recorded", data.status === "Paid" ? "Booking is now fully paid" : "Receipt emailed to the customer");
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Record Payment" onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <p className="text-sm bg-gold-100 text-gold-700 rounded-xl p-3">
          Use this only for money that has <b>already reached you</b> — cash in hand, or a UPI payment you can see in your UPI
          app. Payments customers make on the website appear in <b>Payments → UPI to Verify</b> instead.
        </p>
        {booking ? (
          <div className="bg-purple-50 rounded-xl p-3 text-sm">
            <p className="font-medium">
              #{booking.id} · {booking.name} · {booking.eventType}
            </p>
            <p className="text-gray-500">
              Total {rupees(bookingTotal(booking))} · Paid {rupees(booking.paidAmount)} · <b className="text-[#c58c00]">Due {rupees(due)}</b>
            </p>
          </div>
        ) : (
          <Field label="Booking">
            <select
              value={bookingId}
              onChange={(e) => {
                setReceived(false);
                setBookingId(e.target.value);
                const b = choices.find((x) => String(x.id) === e.target.value);
                setForm((f) => ({ ...f, amount: b ? bookingDue(b) : "" }));
              }}
              className={inputCls}
            >
              {choices.length === 0 && <option value="">No bookings with money due</option>}
              {choices.map((b) => (
                <option key={b.id} value={b.id}>
                  #{b.id} · {b.name} · {b.eventType} · due {rupees(bookingDue(b))}
                </option>
              ))}
            </select>
          </Field>
        )}

        {Number(selected?.pendingAmount) > 0 && (
          <p className="text-sm bg-pink-50 text-pink-700 rounded-xl p-3">
            This customer already paid {rupees(selected.pendingAmount)} by UPI on the website and it's waiting in{" "}
            <b>UPI to Verify</b>. Confirm it there — don't record it again here.
          </p>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field label="Received by">
            <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value, reference: "" })} className={inputCls}>
              <option value="Cash">Cash (in hand)</option>
              <option value="UPI">UPI (into my account)</option>
            </select>
          </Field>
          <Field label="Amount (₹)" hint={due ? `Due: ${rupees(due)}` : null}>
            <input type="number" min="1" max={due || undefined} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className={inputCls} />
          </Field>
        </div>
        <Field
          label={form.method === "UPI" ? "UPI reference number (UTR) — required" : "Note (optional)"}
          hint={form.method === "UPI" ? "The 12-digit number shown for this payment in your UPI app / bank statement" : null}
        >
          <input
            value={form.reference}
            maxLength={30}
            inputMode={form.method === "UPI" ? "numeric" : "text"}
            onChange={(e) => setForm({ ...form, reference: form.method === "UPI" ? e.target.value.replace(/\D/g, "").slice(0, 12) : e.target.value })}
            className={`${inputCls} ${form.method === "UPI" ? "font-mono tracking-wider" : ""}`}
            placeholder={form.method === "UPI" ? "12-digit UTR" : "e.g. received at venue"}
          />
        </Field>

        <label className="flex items-start gap-2 text-sm text-ink/80">
          <input type="checkbox" checked={received} onChange={(e) => setReceived(e.target.checked)} className="mt-1 accent-purple-700" />
          <span>
            I have received <b>₹{Number(form.amount || 0).toLocaleString("en-IN")}</b> {form.method === "UPI" ? "in my UPI account" : "in cash"} from
            this customer.
          </span>
        </label>

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl border text-sm">
            Cancel
          </button>
          <PrimaryButton type="submit" disabled={busy || !selected || !received || !utrOk}>
            {busy ? "Saving..." : "Save payment"}
          </PrimaryButton>
        </div>
      </form>
    </Modal>
  );
}
