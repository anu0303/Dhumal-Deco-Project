import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CheckCircle2, Printer, Mail } from "lucide-react";
import CheckoutHeader from "../components/CheckoutHeader";
import { optionsForBooking, advanceAmount } from "../data/paymentRules";
import { bookingParts, lastEventDate, timeLabel } from "../data/events";

import { API, authFetch } from "../api";

const getAmount = (pkg) => {
  const match = pkg?.match(/₹([\d,]+)/);
  return match ? parseInt(match[1].replace(/,/g, "")) : 0;
};
const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const formatDate = (d) =>
  d ? new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "";
const formatDateTime = (d) =>
  d
    ? new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })
    : "";

const TYPE_LABEL = { full: "Full payment", advance: "50% advance", balance: "Balance", cash: "Cash" };

// ✅ Payment confirmation + receipt (can be printed / saved as PDF)
export default function PaymentSuccess() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user"));
  const [booking, setBooking] = useState(null);

  useEffect(() => {
    authFetch(`${API}/bookings/${id}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((b) => {
        if (!b) return navigate("/payments");
        if (!(Number(b.paidAmount) > 0)) return navigate(`/checkout/${b.id}`, { replace: true });
        setBooking(b);
      })
      .catch(() => navigate("/payments"));
  }, [id]);

  if (!booking) {
    return (
      <div className="min-h-screen bg-ivory">
        <CheckoutHeader step={2} />
      </div>
    );
  }

  const total = getAmount(booking.package);
  const paid = Number(booking.paidAmount || 0);
  const due = Math.max(0, total - paid);
  const fullyPaid = due === 0;
  // Bookings paid before the payments table existed have no rows → show one from the booking itself
  const payments = booking.payments?.length
    ? booking.payments
    : [{
        id: "old",
        amount: paid,
        type: booking.paymentMethod === "Cash" ? "cash" : "full",
        method: booking.paymentMethod === "Cash" ? "Cash" : "UPI",
        upi_id: booking.upiId,
        razorpay_payment_id: booking.razorpayPaymentId,
        paid_at: booking.paidAt,
      }];
  const latest = payments[payments.length - 1];
  const parts = bookingParts(booking);
  const lastDate = lastEventDate(booking);
  const [next] = optionsForBooking(booking, total); // next UPI payment, if one can be made now
  const advanceLeft = Math.max(0, advanceAmount(total) - paid);

  const rows = [
    ["Booking ID", `#${booking.id}`],
    ["Event", `${booking.eventType} · ${booking.package?.split(" - ")[0]}`],
    ...(parts
      ? parts.map((p) => [p.name, `${formatDate(p.date)}${p.time ? `, ${timeLabel(p.time)}` : ""}`])
      : [["Event date", `${formatDate(booking.date)}${booking.eventTime ? `, ${timeLabel(booking.eventTime)}` : ""}`]]),
    ["Venue", booking.venue],
    ["Guests", booking.guests],
    ["Customer", `${booking.name} · +91 ${booking.contact}`],
  ];

  return (
    <div className="min-h-screen bg-ivory print:bg-white">
      <CheckoutHeader step={3} />

      <div className="max-w-xl mx-auto px-6 py-10">
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden print:shadow-none">

          {/* SUCCESS BANNER */}
          <div className="bg-green-50 px-6 py-8 text-center border-b">
            <CheckCircle2 size={56} className="text-green-500 mx-auto" />
            <h1 className="text-2xl font-semibold text-gray-800 mt-3">
              {fullyPaid ? "Payment successful" : advanceLeft > 0 ? "Advance part received" : "Advance received"}
            </h1>
            <p className="text-3xl font-bold text-gray-900 mt-2">{rupees(latest?.amount || paid)}</p>
            <p className="text-sm text-gray-500 mt-2">
              {advanceLeft > 0
                ? `Pay the remaining advance of ${rupees(advanceLeft)} to confirm your ${booking.eventType} decoration.`
                : `Your ${booking.eventType} decoration ${
                    parts && lastDate !== booking.date ? `(${formatDate(booking.date)} – ${formatDate(lastDate)})` : `on ${formatDate(booking.date)}`
                  } is confirmed.`}
            </p>
          </div>

          {/* PAYMENT TOTALS */}
          <div className="px-6 pt-5">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="bg-gray-50 rounded-xl p-3">
                <p className="text-xs text-gray-500">Package</p>
                <p className="font-semibold text-gray-800">{rupees(total)}</p>
              </div>
              <div className="bg-green-50 rounded-xl p-3">
                <p className="text-xs text-gray-500">Paid</p>
                <p className="font-semibold text-green-700">{rupees(paid)}</p>
              </div>
              <div className={`${fullyPaid ? "bg-gray-50" : "bg-orange-50"} rounded-xl p-3`}>
                <p className="text-xs text-gray-500">Balance due</p>
                <p className={`font-semibold ${fullyPaid ? "text-gray-800" : "text-orange-600"}`}>{rupees(due)}</p>
              </div>
            </div>
          </div>

          {/* PAYMENTS MADE */}
          <div className="px-6 py-5">
            <div className="flex justify-between items-center mb-3">
              <h2 className="font-semibold text-gray-800">Payment receipt</h2>
              <span className="text-xs text-gray-400">DhumalDeco · Dhargal, Pernem, Goa</span>
            </div>

            <div className="space-y-2">
              {payments.map((p) => (
                <div key={p.id} className="border rounded-xl px-4 py-3 text-sm">
                  <div className="flex justify-between font-medium text-gray-800">
                    <span>{TYPE_LABEL[p.type] || p.type} · {p.method}</span>
                    <span>{rupees(p.amount)}</span>
                  </div>
                  <div className="text-xs text-gray-500 mt-1 space-y-0.5">
                    <p>{formatDateTime(p.paid_at)}</p>
                    {p.upi_id && <p>From UPI ID: {p.upi_id}</p>}
                    {p.utr && <p>UPI reference (UTR): {p.utr}</p>}
                    {p.razorpay_payment_id && <p className="break-all">Transaction ID: {p.razorpay_payment_id}</p>}
                  </div>
                </div>
              ))}
            </div>

            <dl className="divide-y text-sm mt-4">
              {rows.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-2.5">
                  <dt className="text-gray-500">{k}</dt>
                  <dd className="text-gray-800 font-medium text-right break-all">{v}</dd>
                </div>
              ))}
            </dl>

            <p className="flex items-center gap-2 text-xs text-gray-500 mt-4 bg-gray-50 rounded-lg px-3 py-2 print:hidden">
              <Mail size={14} /> A copy of this receipt has been sent to {booking.email}
            </p>
          </div>

          {/* ACTIONS */}
          <div className="px-6 pb-6 space-y-3 print:hidden">
            {!fullyPaid &&
              (next ? (
                <button
                  onClick={() => navigate(`/checkout/${booking.id}`)}
                  className="w-full bg-purple-600 hover:bg-purple-700 text-white py-2.5 rounded-xl font-medium"
                >
                  {next.label} · {rupees(next.amount)} by UPI
                </button>
              ) : (
                <div className="bg-blue-50 text-blue-700 text-sm rounded-xl p-3 text-center">
                  Remaining {rupees(due)} is paid after the event — you can pay it here from {formatDate(lastDate)}.
                </div>
              ))}
            <div className="flex gap-3">
              <button
                onClick={() => window.print()}
                className="flex-1 border border-purple-600 text-purple-600 py-2.5 rounded-xl font-medium flex items-center justify-center gap-2 hover:bg-purple-50"
              >
                <Printer size={16} /> Print / Save PDF
              </button>
              <button
                onClick={() => navigate("/payments")}
                className="flex-1 border py-2.5 rounded-xl font-medium text-gray-700 hover:bg-gray-50"
              >
                Go to My Payments
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
