import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "../utils/toast";
import Sidebar from "../components/Sidebar";
import { optionsForBooking } from "../data/paymentRules";
import { API, authFetch } from "../api";

const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const when = (v) =>
  v ? new Date(v).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "";
const amountOf = (pkg) => {
  const m = String(pkg || "").match(/₹([\d,]+)/);
  return m ? Number(m[1].replace(/,/g, "")) : 0;
};
const TYPE = { full: "Full payment", advance: "Advance", balance: "Balance", cash: "Cash payment" };
const STATUS = {
  Paid: ["Paid", "bg-green-100 text-green-700"],
  Submitted: ["Received · receipt coming", "bg-blue-100 text-blue-700"],
  Rejected: ["Not received", "bg-pink-100 text-pink-700"],
};

// ✅ Payments — every payment the customer made (like the "Payments" / "Transactions" page on real sites),
// plus what is still due on each booking
export default function MyPayments() {
  const navigate = useNavigate();
  const [payments, setPayments] = useState(null);
  const [bookings, setBookings] = useState([]);

  const [switching, setSwitching] = useState(null);
  const loadBookings = () =>
    authFetch(`${API}/bookings/mine`)
      .then((r) => r.json())
      .then((d) => setBookings(Array.isArray(d) ? d : []))
      .catch(() => {});

  // 💳 Pay in cash instead of UPI (or the other way round) — any time until it's paid
  const switchMethod = async (b) => {
    const method = b.paymentMethod === "Cash" ? "UPI" : "Cash";
    setSwitching(b.id);
    try {
      const res = await authFetch(`${API}/bookings/${b.id}/payment-method`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ method }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      // Switched to UPI with something to pay now → straight to the payment page
      if (method === "UPI" && optionsForBooking({ ...b, paymentMethod: "UPI" }).length > 0) {
        toast.success("Payment method updated", "Taking you to the payment page");
        return navigate(`/checkout/${b.id}`);
      }
      toast.success("Payment method updated", method === "UPI" ? "You'll pay by UPI" : "You'll pay in cash");
      loadBookings();
    } catch (err) {
      toast.error("Couldn't change the payment method", err.message);
    } finally {
      setSwitching(null);
    }
  };

  useEffect(() => {
    authFetch(`${API}/bookings/my-payments`)
      .then((r) => r.json())
      .then((d) => setPayments(Array.isArray(d) ? d : []))
      .catch(() => setPayments([]));
    loadBookings();
  }, []);

  const paidTotal = (payments || []).filter((p) => p.status === "Paid").reduce((n, p) => n + Number(p.amount), 0);
  // Bookings with money still to pay (not cancelled, not a quote that is still pending)
  const due = bookings
    .filter((b) => b.status !== "Cancelled" && (!b.quoteStatus || b.quoteStatus === "Accepted"))
    .map((b) => ({ b, left: Math.max(0, amountOf(b.package) - Number(b.paidAmount || 0)), canPayNow: optionsForBooking(b).length > 0 }))
    .filter((x) => x.left > 0 && !(Number(x.b.pendingAmount) > 0));
  const dueTotal = due.reduce((n, x) => n + x.left, 0);

  return (
    <div className="min-h-screen bg-ivory flex">
      <Sidebar active="mypayments" />

      <div className="flex-1 min-w-0 px-4 sm:px-8 pt-20 pb-10 lg:p-10">
        <div className="max-w-4xl">
          <p className="eyebrow">Account</p>
          <h1 className="text-3xl md:text-4xl text-purple-900 mt-2">Payments</h1>
          <p className="text-ink/60 mt-2 mb-8">Every payment you've made, with receipts — and what's still to pay.</p>

          {/* SUMMARY */}
          <div className="grid sm:grid-cols-2 gap-4 mb-8">
            <div className="bg-white rounded-3xl shadow-soft p-5 border-l-4 border-green-600">
              <p className="text-sm text-ink/60">Total paid</p>
              <p className="font-display text-3xl text-purple-900 mt-1">{rupees(paidTotal)}</p>
            </div>
            <div className="bg-white rounded-3xl shadow-soft p-5 border-l-4 border-gold-500">
              <p className="text-sm text-ink/60">Still to pay</p>
              <p className="font-display text-3xl text-purple-900 mt-1">{rupees(dueTotal)}</p>
            </div>
          </div>

          {/* STILL TO PAY */}
          {due.length > 0 && (
            <section className="mb-10">
              <h2 className="text-xl text-purple-900 mb-3">Still to pay</h2>
              <div className="bg-white rounded-3xl shadow-soft divide-y divide-purple-50">
                {due.map(({ b, left, canPayNow }) => (
                  <div key={b.id} className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">
                        {b.eventType} · {String(b.package).split(" - ")[0]}
                      </p>
                      <p className="text-xs text-ink/50">
                        Booking #{b.id} · {b.paymentMethod === "Cash" ? "paying in cash" : "paying by UPI"} ·{" "}
                        <button
                          onClick={() => switchMethod(b)}
                          disabled={switching === b.id}
                          className="text-purple-700 font-medium hover:underline disabled:opacity-50"
                        >
                          {switching === b.id ? "Changing..." : b.paymentMethod === "Cash" ? "Pay by UPI instead" : "Pay in cash instead"}
                        </button>
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <p className="font-semibold text-gold-700 whitespace-nowrap">{rupees(left)}</p>
                      {b.paymentMethod !== "Cash" && canPayNow ? (
                        <button onClick={() => navigate(`/checkout/${b.id}`)} className="btn-primary !py-2 !px-4 text-sm">
                          Pay now
                        </button>
                      ) : (
                        <span className="text-xs text-ink/50 max-w-[10rem] text-right">
                          {b.paymentMethod === "Cash" ? "Pay Dhumal Decorator in cash" : "Balance is paid after the event"}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* HISTORY */}
          <h2 className="text-xl text-purple-900 mb-3">Payment history</h2>
          {payments === null ? (
            <div className="flex justify-center py-16">
              <div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : payments.length === 0 ? (
            <div className="bg-white rounded-3xl shadow-soft p-10 text-center text-ink/50">
              <p>No payments yet.</p>
              <Link to="/payments" className="text-purple-700 text-sm hover:underline">
                Go to My Bookings →
              </Link>
            </div>
          ) : (
            <div className="bg-white rounded-3xl shadow-soft divide-y divide-purple-50">
              {payments.map((p) => {
                const [label, tone] = STATUS[p.status] || [p.status, "bg-gray-100 text-gray-600"];
                return (
                  <div key={p.id} className="p-4 sm:p-5 flex flex-wrap items-center gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-ink">
                        {TYPE[p.type] || p.type} · {p.eventType}
                      </p>
                      <p className="text-xs text-ink/50">
                        Booking #{p.booking_id} · {when(p.at)} · {p.method}
                        {p.utr ? ` · UTR ${p.utr}` : ""}
                      </p>
                      {p.status === "Rejected" && p.note && <p className="text-xs text-pink-700 mt-0.5">{p.note}</p>}
                    </div>
                    <div className="text-right ml-auto">
                      <p className="font-semibold text-ink">{rupees(p.amount)}</p>
                      <span className={`inline-block text-[11px] px-2 py-0.5 rounded-full mt-1 ${tone}`}>{label}</span>
                    </div>
                    {p.status === "Paid" && (
                      <button
                        onClick={() => navigate(`/payment-success/${p.booking_id}`)}
                        className="w-full sm:w-auto text-sm text-purple-700 border border-purple-200 rounded-full px-4 py-1.5 hover:bg-purple-50"
                      >
                        Receipt
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
