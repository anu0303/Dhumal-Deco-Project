import { useEffect, useState } from "react";
import { toast } from "../utils/toast";
import { CheckCircle2, XCircle, Smartphone } from "lucide-react";

import { API, adminFetch } from "../api";
const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const when = (d) =>
  d ? new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";

// ✅ Admin → "UPI to Verify": customers who paid by scanning the UPI QR.
// The decorator checks his UPI app / bank statement for the amount + UTR, then confirms or rejects.
export default function AdminUpiVerify({ onChange }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);

  const load = () =>
    adminFetch(`${API}/payment/upi/pending`)
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setRows(list);
        onChange?.(list.length);
      })
      .catch(() => toast.error("Couldn't load payments"))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, []);

  const act = async (p, action) => {
    let reason = "";
    if (action === "reject") {
      reason = window.prompt(
        `Reject ${rupees(p.amount)} from ${p.name}? Tell the customer why:`,
        "We could not find this payment in our UPI account."
      );
      if (reason === null) return;
    } else if (!window.confirm(`Did you receive ${rupees(p.amount)} with UTR ${p.utr} in your UPI app?`)) {
      return;
    }

    setBusy(p.id);
    try {
      const res = await adminFetch(`${API}/payment/upi/${p.id}/${action}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(action === "confirm" ? "Payment confirmed — receipt emailed to the customer" : "Payment rejected — customer informed");
      load();
    } catch (err) {
      toast.error(err.message || "Something went wrong");
    } finally {
      setBusy(null);
    }
  };

  if (loading) return <p className="text-gray-400">Loading…</p>;

  return (
    <div className="space-y-4">
      <div className="bg-blue-50 text-blue-800 text-sm rounded-xl p-4 flex gap-3">
        <Smartphone className="shrink-0" size={20} />
        <p>
          Open your UPI app (Google Pay / PhonePe / bank app), find a payment with the same <b>amount</b> and <b>UPI reference
          number (UTR)</b>, then click <b>Confirm</b>. The customer immediately gets a receipt email.
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-52 text-gray-400">
          <p className="text-lg font-medium">No UPI payments waiting</p>
        </div>
      ) : (
        rows.map((p) => (
          <div key={p.id} className="bg-white rounded-2xl shadow p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-2xl font-bold text-gray-800">{rupees(p.amount)}</p>
              <p className="text-xs text-gray-500 capitalize">{p.type === "full" ? "Full payment" : p.type}</p>
            </div>
            <div className="flex-1 min-w-[220px]">
              <p className="font-medium text-gray-800">
                {p.name} · {p.contact}
              </p>
              <p className="text-sm text-gray-500">
                Booking #{p.booking_id} · {p.eventType} on {p.date} · {p.package}
              </p>
              <p className="text-sm mt-1">
                UTR: <span className="font-mono font-semibold tracking-wider">{p.utr}</span>
                <span className="text-gray-400"> · submitted {when(p.submitted_at)}</span>
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => act(p, "confirm")}
                disabled={busy === p.id}
                className="flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white text-sm px-4 py-2 rounded-lg disabled:opacity-60"
              >
                <CheckCircle2 size={16} /> Confirm received
              </button>
              <button
                onClick={() => act(p, "reject")}
                disabled={busy === p.id}
                className="flex items-center gap-1.5 border border-red-300 text-red-600 hover:bg-red-50 text-sm px-4 py-2 rounded-lg disabled:opacity-60"
              >
                <XCircle size={16} /> Reject
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
