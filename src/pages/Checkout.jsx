import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { toast } from "../utils/toast";
import { ShieldCheck, AlertCircle, Copy, Clock, QrCode, Check } from "lucide-react";
import qrcode from "../utils/qrcode";
import CheckoutHeader from "../components/CheckoutHeader";
import { optionsForBooking, advanceAmount, ADVANCE_PERCENT, UPI_LIMIT, upiPartsFor } from "../data/paymentRules";
import { designImage, bookingDesign } from "../data/designImages";
import { findEvent, bookingParts, lastEventDate, timeLabel } from "../data/events";

import { API, authFetch } from "../api";

const getAmount = (pkg) => {
  const match = pkg?.match(/₹([\d,]+)/);
  return match ? parseInt(match[1].replace(/,/g, "")) : 0;
};
const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

const formatDate = (d) =>
  d ? new Date(d + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "long", year: "numeric" }) : "";

export default function Checkout() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user"));

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState(""); // shown when payment fails or is cancelled
  const [option, setOption] = useState(null); // "full" | "advance" | "balance" — customer's choice when there are 2
  const [mode, setMode] = useState("upi_qr"); // "upi_qr" (default) or "razorpay" — set in backend/.env
  const [qr, setQr] = useState(null); // { paymentId, amount, link, upiId, upiName, image }
  const [utr, setUtr] = useState("");
  const [verifying, setVerifying] = useState(false); // paid in the Razorpay window → confirming with our server

  useEffect(() => {
    fetch(`${API}/payment/upi/config`)
      .then((r) => r.json())
      .then((c) => c?.mode && setMode(c.mode))
      .catch(() => {});
  }, []);

  const loadBooking = () =>
    authFetch(`${API}/bookings/${id}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((b) => {
        if (!b) {
          toast.error("We couldn't find that booking");
          navigate("/payments");
          return;
        }
        if (b.paymentStatus === "Paid") {
          navigate(`/payment-success/${b.id}`, { replace: true });
          return;
        }
        setBooking(b);
        setLoading(false);
      })
      .catch(() => {
        toast.error("Something went wrong", "Please check your connection and try again");
        setLoading(false);
      });

  useEffect(() => {
    loadBooking();
  }, [id]);

  const total = getAmount(booking?.package);
  const paidSoFar = Number(booking?.paidAmount || 0);
  const options = booking ? optionsForBooking(booking, total) : [];
  const advance = advanceAmount(total);
  const design = bookingDesign(findEvent(booking?.eventType), booking?.design, booking?.designTitle);
  const selected = options.find((o) => o.type === option) || options[0];
  const amount = selected?.amount || 0;
  const packageName = booking?.package?.split(" - ")[0];
  // Wedding with several functions: [{ name, price, date, design }]
  const parts = bookingParts(booking);
  const event = findEvent(booking?.eventType);
  const lastDate = lastEventDate(booking);
  const advanceLeft = Math.max(0, advance - paidSoFar);

  const pending = booking?.pending || []; // UPI payment submitted, waiting for the decorator
  const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
  const [rejected, setRejected] = useState(null); // reason, when the decorator couldn't find the payment
  const pendingKey = pending.map((p) => p.id).join(",");

  // ✅ Live update: while a UPI payment is being verified, check every 5 seconds.
  // The moment Dhumal Decorator clicks "Confirm" in the admin panel, this page opens the receipt by itself.
  useEffect(() => {
    if (!pendingKey) return;
    let stopped = false;
    const check = async () => {
      for (const pid of pendingKey.split(",")) {
        try {
          const res = await authFetch(`${API}/payment/upi/${pid}/status`);
          if (!res.ok || stopped) continue;
          const s = await res.json();
          if (s.status === "Paid") {
            stopped = true;
            toast.success("Payment successful", `${rupees(s.amount)} received. Your receipt is on its way`);
            navigate(`/payment-success/${s.bookingId}`, { replace: true });
            return;
          }
          if (s.status === "Rejected") {
            stopped = true;
            setRejected(s.reason || "We could not find this payment in our account.");
            loadBooking();
            return;
          }
        } catch {
          /* offline for a moment — try again next time */
        }
      }
    };
    const t = setInterval(check, 5000);
    return () => {
      stopped = true;
      clearInterval(t);
    };
  }, [pendingKey]);

  // ✅ UPI QR: get a QR for the exact amount from our server
  const startQr = async () => {
    setError("");
    setRejected(null);
    setPaying(true);
    try {
      const res = await authFetch(`${API}/payment/upi/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: booking.id, option: selected.type }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      const code = qrcode(0, "M");
      code.addData(data.link);
      code.make();
      setQr({ ...data, image: code.createDataURL(6, 2) });
      setUtr("");
    } catch (err) {
      setError(err.message || "Could not start the payment. Please try again.");
    } finally {
      setPaying(false);
    }
  };

  // Customer paid in their UPI app → send the 12-digit UPI reference number
  const submitUtr = async () => {
    const clean = utr.replace(/\s/g, "");
    if (!/^\d{12}$/.test(clean)) {
      setError("Enter the 12-digit UPI reference number (UTR) from your UPI app.");
      return;
    }
    setError("");
    setPaying(true);
    try {
      const res = await authFetch(`${API}/payment/upi/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId: qr.paymentId, bookingId: booking.id, utr: clean }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success("Booking confirmed", "Your date is reserved");
      setQr(null);
      loadBooking();
    } catch (err) {
      setError(err.message || "Could not submit. Please try again.");
    } finally {
      setPaying(false);
    }
  };

  const copyUpiId = () => {
    navigator.clipboard?.writeText(qr.upiId).then(() => toast.success("Copied to clipboard"));
  };

  const payNow = async () => {
    if (!window.Razorpay) {
      setError("Payment service could not load. Check your internet connection and refresh the page.");
      return;
    }

    setError("");
    setPaying(true);

    try {
      // STEP 1: Create the order on our server (amount comes from the booking there)
      const res = await authFetch(`${API}/payment/order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: booking.id, option: selected.type }),
      });
      const order = await res.json();

      if (!order.id) {
        setError(order.error || "Could not start the payment. Please try again.");
        setPaying(false);
        return;
      }

      // STEP 2: Open Razorpay with ONLY UPI (client accepts UPI and cash only)
      const rzp = new window.Razorpay({
        key: order.key,
        amount: order.amount,
        currency: "INR",
        name: "DhumalDeco",
        description: `${selected.label} – Booking #${booking.id}`,
        image: `${window.location.origin}/logo.png`,
        order_id: order.id,

        prefill: {
          name: user?.name,
          email: user?.email,
          contact: user?.phone || booking.contact,
        },

        // Only UPI (client accepts UPI and cash only). Razorpay's own UPI section is kept
        // (QR code / UPI ID / UPI apps — whatever is enabled on the account) and every other
        // method is hidden. The server also checks that the payment was made by UPI.
        config: {
          display: {
            hide: [
              { method: "card" },
              { method: "netbanking" },
              { method: "wallet" },
              { method: "emi" },
              { method: "cardless_emi" },
              { method: "paylater" },
            ],
            preferences: { show_default_blocks: true },
          },
        },

        // STEP 3: Payment done → verify on our server → show receipt
        handler: async (response) => {
          setVerifying(true);
          try {
            const verifyRes = await authFetch(`${API}/payment/verify`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
                bookingId: booking.id,
              }),
            });
            const data = await verifyRes.json();

            if (data.success) {
              toast.success("Payment successful", "Your receipt is ready");
              navigate(`/payment-success/${booking.id}`, { replace: true });
            } else {
              setVerifying(false);
              setError("We couldn't verify this payment. If money was deducted, it will be refunded or contact us.");
            }
          } catch {
            setVerifying(false);
            setError("We couldn't confirm the payment. Please check My Payments before paying again.");
          } finally {
            setPaying(false);
          }
        },

        modal: {
          ondismiss: () => {
            setPaying(false);
            setError("Payment cancelled. Your booking is saved — you can pay whenever you're ready.");
          },
        },

        theme: { color: "#5E2E4A" },
      });

      rzp.on("payment.failed", (response) => {
        setError(`Payment failed: ${response.error.description}. No money was taken — please try again.`);
      });

      rzp.open();
    } catch (err) {
      console.error(err);
      setError("Something went wrong. Please try again.");
      setPaying(false);
    }
  };

  // Paid in the Razorpay window → short "confirming" screen while our server checks it, then the receipt
  if (verifying) {
    return (
      <div className="min-h-screen bg-ivory flex flex-col items-center justify-center px-6 text-center">
        <div className="w-12 h-12 border-4 border-purple-200 border-t-purple-700 rounded-full animate-spin" />
        <h1 className="text-2xl text-purple-900 mt-6">Confirming your payment…</h1>
        <p className="text-ink/60 mt-2 max-w-sm">This takes a few seconds. Please don't close or refresh this page.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-ivory">
        <CheckoutHeader step={1} />
        <div className="flex justify-center items-center h-96">
          <div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  const Row = ({ label, value }) => (
    <div className="flex justify-between gap-4 py-2.5">
      <span className="text-sm text-gray-500">{label}</span>
      <span className="text-sm text-gray-800 font-medium text-right">{value}</span>
    </div>
  );

  return (
    <div className="min-h-screen bg-ivory">
      <CheckoutHeader step={1} />

      <div className="max-w-5xl mx-auto px-6 py-8">
        <h1 className="text-2xl font-semibold text-gray-800">Complete your payment</h1>
        <p className="text-sm text-gray-500 mb-6">Booking #{booking.id} · Pay by UPI to confirm your decoration</p>

        {error && (
          <div className="mb-6 flex gap-3 items-start bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid md:grid-cols-5 gap-6">

          {/* BOOKING SUMMARY */}
          <div className="md:col-span-3 bg-white rounded-2xl shadow-sm p-6">
            <h2 className="font-semibold text-gray-800 mb-2">Booking summary</h2>
            {parts && (
              <div className="mb-3 space-y-2">
                {parts.map((p) => {
                  const d = bookingDesign(event, p.design, p.designTitle);
                  return (
                    <div key={p.name} className="flex items-center gap-3 bg-purple-50/60 rounded-xl p-2.5">
                      {d ? (
                        <img src={designImage(d.file)} alt={d.title} className="w-14 h-14 object-cover rounded-lg" />
                      ) : (
                        <div className="w-14 h-14 rounded-lg bg-purple-100" />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-gray-800 text-sm">{p.name}</p>
                        <p className="text-xs text-gray-500">
                          {formatDate(p.date)}
                          {d ? ` · ${d.title}` : ""}
                        </p>
                      </div>
                      <span className="text-sm text-gray-700">{rupees(p.price)}</span>
                    </div>
                  );
                })}
              </div>
            )}
            {design && (
              <div className="flex items-center gap-4 mb-3 bg-purple-50/60 rounded-xl p-3">
                <img src={designImage(design.file)} alt={design.title} className="w-20 h-20 object-cover rounded-lg" />
                <div>
                  <p className="text-xs text-gray-500">Chosen design</p>
                  <p className="font-medium text-gray-800">{design.title}</p>
                </div>
              </div>
            )}
            <div className="divide-y">
              <Row label="Package" value={`${booking.eventType} · ${packageName}`} />
              <Row
                label={parts && lastDate !== booking.date ? "Dates" : "Event date"}
                value={
                  parts && lastDate !== booking.date
                    ? `${formatDate(booking.date)} – ${formatDate(lastDate)}`
                    : `${formatDate(booking.date)}${booking.eventTime ? `, ${timeLabel(booking.eventTime)}` : ""}`
                }
              />
              <Row label="Venue" value={booking.venue} />
              <Row label="Guests" value={booking.guests} />
              <Row label="Booked by" value={booking.name} />
              <Row label="Mobile" value={`+91 ${booking.contact}`} />
            </div>
            <Link to="/payments" className="inline-block mt-4 text-sm text-purple-600 hover:underline">
              ← Back to My Bookings
            </Link>
          </div>

          {/* PAYMENT */}
          <div className="md:col-span-2 bg-white rounded-2xl shadow-sm p-6 h-fit">
            <h2 className="font-semibold text-gray-800 mb-4">Price details</h2>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-gray-600">
                <span>{packageName}</span>
                <span>{rupees(total)}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Convenience fee</span>
                <span className="text-green-600">FREE</span>
              </div>
              {paidSoFar > 0 && (
                <div className="flex justify-between text-green-700">
                  <span>Already paid</span>
                  <span>− {rupees(paidSoFar)}</span>
                </div>
              )}
              <div className="border-t pt-3 mt-3 flex justify-between text-base font-semibold text-gray-800">
                <span>{paidSoFar > 0 ? "Balance due" : "Total"}</span>
                <span>{rupees(total - paidSoFar)}</span>
              </div>
            </div>

            {/* UP TO ₹1,00,000: customer chooses full payment or 50% advance */}
            {options.length > 1 && pending.length === 0 && (
              <div className="mt-6">
                <p className="text-sm font-medium text-gray-800 mb-2">How much do you want to pay now?</p>
                <div className="space-y-2">
                  {options.map((o) => (
                    <label
                      key={o.type}
                      className={`flex items-start gap-3 border rounded-xl p-3 cursor-pointer transition ${
                        selected.type === o.type ? "border-purple-500 bg-purple-50 ring-2 ring-purple-100" : "hover:border-purple-300"
                      }`}
                    >
                      <input
                        type="radio"
                        name="payPlan"
                        checked={selected.type === o.type}
                        onChange={() => {
                          setOption(o.type);
                          setError("");
                          setQr(null);
                        }}
                        className="mt-1 accent-purple-600"
                      />
                      <div className="flex-1">
                        <div className="flex justify-between gap-2 font-medium text-gray-800 text-sm">
                          <span>{o.type === "full" ? "Full payment" : `${ADVANCE_PERCENT}% advance`}</span>
                          <span>{rupees(o.amount)}</span>
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">{o.note}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* PAYMENT PLAN: 50% now, 50% after the event (each UPI payment max ₹1,00,000) */}
            {options.length <= 1 && (
            <div className="mt-6 border rounded-xl divide-y text-sm">
              <div className={`flex justify-between p-3 ${advanceLeft === 0 ? "text-green-700" : "bg-purple-50 font-medium text-gray-800"}`}>
                <span>
                  {advanceLeft === 0 ? "Paid · " : "1. "}
                  {ADVANCE_PERCENT}% advance · while booking
                  {upiPartsFor(advance) > 1 && (
                    <span className="block text-xs font-normal text-gray-500">
                      in {upiPartsFor(advance)} UPI payments{advanceLeft > 0 && paidSoFar > 0 ? ` · ${rupees(advanceLeft)} left` : ""}
                    </span>
                  )}
                </span>
                <span>{rupees(advance)}</span>
              </div>
              <div className={`flex justify-between p-3 ${advanceLeft === 0 ? "bg-purple-50 font-medium text-gray-800" : "text-gray-500"}`}>
                <span>
                  2. Remaining {100 - ADVANCE_PERCENT}% · after the event
                  {upiPartsFor(total - advance) > 1 && (
                    <span className="block text-xs font-normal text-gray-500">in {upiPartsFor(total - advance)} UPI payments</span>
                  )}
                </span>
                <span>{rupees(total - advance)}</span>
              </div>
            </div>
            )}
            {selected?.parts > 1 && (
              <p className="mt-3 text-xs text-gray-500 bg-gray-50 rounded-lg p-3">
                UPI allows {rupees(UPI_LIMIT)} per payment, so larger amounts are paid in parts. {selected.note}
              </p>
            )}

            <div className="mt-6 border rounded-xl p-4 bg-purple-50/50">
              <div className="flex items-center gap-2 font-medium text-gray-800">
                Pay using UPI
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Scan the QR code with your phone. Works with any UPI app:
              </p>
              <div className="flex flex-wrap gap-2 mt-3">
                {["Google Pay", "PhonePe", "Paytm", "BHIM", "Any UPI app"].map((app) => (
                  <span key={app} className="text-xs bg-white border rounded-full px-3 py-1 text-gray-600">
                    {app}
                  </span>
                ))}
              </div>
            </div>

            {rejected && pending.length === 0 && (
              <div className="mt-6 bg-pink-50 border border-pink-200 text-pink-800 rounded-xl p-4 text-sm">
                <p className="font-semibold">Payment not verified</p>
                <p className="mt-1">{rejected}</p>
                <p className="mt-1">If money was deducted, reply to the email we sent with a screenshot. Otherwise you can pay again below.</p>
              </div>
            )}

            {pending.length > 0 ? (
              /* Payment submitted — waiting for Dhumal Decorator to confirm */
              <div className="mt-6 bg-green-50 border border-green-200 text-green-900 rounded-xl p-5 text-sm text-center">
                <span className="w-12 h-12 mx-auto mb-2 rounded-full bg-green-600 text-white flex items-center justify-center">
                  <Check size={26} strokeWidth={2.5} />
                </span>
                <p className="font-semibold text-base">Booking confirmed — your date is reserved</p>
                {pending.map((p) => (
                  <p key={p.id} className="mt-1 text-green-800">
                    {rupees(p.amount)} received · UPI ref <span className="font-mono">{p.utr}</span>
                  </p>
                ))}
                <p className="mt-2 text-green-800">
                  You don't need to do anything else. Dhumal Decorator will match the payment with his account and email you the
                  final receipt.
                </p>
                <Link to="/payments" className="inline-block mt-3 text-purple-700 font-medium hover:underline">
                  Go to My Bookings →
                </Link>
              </div>
            ) : !selected ? (
              <div className="mt-6 bg-yellow-50 border border-yellow-200 text-yellow-800 text-sm rounded-xl p-4">
                {paidSoFar > 0
                  ? `Your advance is paid. The remaining ${rupees(total - paidSoFar)} can be paid from ${formatDate(lastDate)} (your ${parts ? "last function" : "event"} day).`
                  : "Online payment isn't available for this booking."}
              </div>
            ) : mode === "upi_qr" && qr ? (
              /* STEP 2: scan the QR, then enter the UPI reference number */
              <div className="mt-6 border-2 border-purple-200 rounded-2xl p-5 text-center">
                <p className="text-sm text-gray-500">Scan & pay with any UPI app</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">{rupees(qr.amount)}</p>
                <img src={qr.image} alt="UPI QR code" className="w-56 h-56 mx-auto mt-3 border rounded-xl p-2 bg-white" />
                <p className="text-sm font-medium text-gray-800 mt-2">{qr.upiName}</p>
                <button onClick={copyUpiId} className="text-xs text-gray-500 inline-flex items-center gap-1 hover:text-purple-700">
                  {qr.upiId} <Copy size={12} />
                </button>

                {isMobile && (
                  <a href={qr.link} className="block mt-3 bg-purple-600 text-white py-2.5 rounded-xl font-medium">
                    Open UPI app to pay
                  </a>
                )}

                <ol className="text-left text-xs text-gray-600 mt-4 space-y-1 list-decimal pl-5">
                  <li>Open Google Pay / PhonePe / Paytm / BHIM and scan this QR (the amount is filled in).</li>
                  <li>Complete the payment with your UPI PIN.</li>
                  <li>
                    Copy the <b>12-digit UPI reference number</b> (called UTR / UPI Ref No. / UPI transaction ID) from the payment
                    details and enter it below.
                  </li>
                </ol>

                <input
                  value={utr}
                  onChange={(e) => setUtr(e.target.value.replace(/\D/g, "").slice(0, 12))}
                  inputMode="numeric"
                  placeholder="12-digit UPI reference number"
                  className="w-full border rounded-xl px-4 py-3 mt-4 text-center font-mono tracking-widest"
                />
                <button
                  onClick={submitUtr}
                  disabled={paying || utr.length !== 12}
                  className="w-full mt-3 bg-purple-600 hover:bg-purple-700 text-white py-3 rounded-xl font-medium disabled:opacity-50"
                >
                  {paying ? "Submitting..." : "I have paid — submit"}
                </button>
                <button onClick={() => setQr(null)} className="mt-2 text-xs text-gray-500 hover:underline">
                  Cancel / change amount
                </button>
              </div>
            ) : (
            <button
              onClick={mode === "upi_qr" ? startQr : payNow}
              disabled={paying}
              className="w-full mt-6 bg-purple-600 hover:bg-purple-700 text-white py-3 rounded-xl font-medium disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {paying && <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
              {!paying && mode === "upi_qr" && <QrCode size={18} />}
              {paying
                ? mode === "upi_qr" ? "Preparing QR..." : "Waiting for payment..."
                : error && mode !== "upi_qr"
                ? `Retry payment · ${rupees(amount)}`
                : `${selected.label} · ${rupees(amount)} by UPI`}
            </button>
            )}

            <p className="flex items-center justify-center gap-1 text-xs text-gray-400 mt-3">
              <ShieldCheck size={14} />{" "}
              {mode === "upi_qr" ? "Paid directly to Dhumal Decorator's UPI account" : "100% secure payment · Powered by Razorpay"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
