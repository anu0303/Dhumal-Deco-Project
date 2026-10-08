import { useMemo, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { CreditCard, Plus, Wallet, Smartphone, ListChecks } from "lucide-react";
import AdminUpiVerify from "../components/AdminUpiVerify";
import RecordPayment from "./RecordPayment";
import { Card, PageHeader, Pills, SearchBox, Spinner, Empty, Badge, StatCard, PrimaryButton, rupees, niceDate, bookingDue, bookingDates, useAdminData } from "./ui";

const TYPE = { full: "Full payment", advance: "Advance", balance: "Balance", cash: "Cash" };

// ✅ Payments — verify UPI payments, collect cash, and every payment ever received
export default function Payments() {
  const { refreshCounts } = useOutletContext() || {};
  const payments = useAdminData("/admin/payments");
  const bookings = useAdminData("/bookings");
  const [tab, setTab] = useState("verify");
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [recording, setRecording] = useState(null); // true = choose booking, or a booking

  const lastCount = useRef(null);
  const reloadAll = () => {
    payments.reload(true);
    bookings.reload(true);
    refreshCounts?.();
  };

  const paid = payments.data.filter((p) => p.status === "Paid");
  const collected = paid.reduce((s, p) => s + Number(p.amount), 0);
  const active = bookings.data.filter((b) => b.status !== "Cancelled" && (!b.quoteStatus || b.quoteStatus === "Accepted"));
  const toCollect = active.reduce((s, b) => s + bookingDue(b), 0);
  const cashPending = active.filter((b) => b.paymentMethod === "Cash" && bookingDue(b) > 0);
  const verifying = payments.data.filter((p) => p.status === "Submitted").length;

  const shown = useMemo(() => {
    const s = search.trim().toLowerCase();
    return payments.data.filter(
      (p) =>
        (filter === "All" || p.status === filter || p.method === filter) &&
        (!s || [p.id, p.booking_id, p.name, p.utr, p.contact].some((v) => String(v || "").toLowerCase().includes(s)))
    );
  }, [payments.data, filter, search]);

  return (
    <div>
      <PageHeader
        title="Payments"
        subtitle="Verify UPI payments, record cash and see every payment received"
        action={
          <PrimaryButton onClick={() => setRecording(true)}>
            <Plus size={16} /> Record Payment
          </PrimaryButton>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard icon={<Wallet size={18} className="text-purple-700" />} label="Total collected" value={rupees(collected)} />
        <StatCard icon={<CreditCard size={18} className="text-purple-700" />} label="Still to collect" value={rupees(toCollect)} />
        <StatCard icon={<Smartphone size={18} className="text-purple-700" />} label="UPI to verify" value={verifying} />
        <StatCard icon={<ListChecks size={18} className="text-purple-700" />} label="Payments received" value={paid.length} />
      </div>

      <div className="mb-5">
        <Pills
          options={[
            ["verify", `UPI to Verify${verifying ? ` (${verifying})` : ""}`],
            ["cash", `Cash to Collect${cashPending.length ? ` (${cashPending.length})` : ""}`],
            ["all", "All Payments"],
          ]}
          value={tab}
          onChange={setTab}
        />
      </div>

      {tab === "verify" && (
        <AdminUpiVerify
          onChange={(n) => {
            // refresh the totals only when the list of UPI payments to verify changes
            if (lastCount.current !== null && lastCount.current !== n) reloadAll();
            lastCount.current = n;
          }}
        />
      )}

      {tab === "cash" && (
        <Card className="overflow-x-auto">
          {bookings.loading ? (
            <Spinner />
          ) : cashPending.length === 0 ? (
            <Empty icon={<Wallet size={40} />} text="No cash to collect" />
          ) : (
            <table className="w-full text-sm min-w-[720px]">
              <thead className="bg-purple-50 text-gray-500 text-left">
                <tr>
                  {["Booking", "Customer", "Event date", "Paid", "Due", ""].map((h) => (
                    <th key={h} className="px-4 py-3 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cashPending.map((b) => (
                  <tr key={b.id} className="border-t">
                    <td className="px-4 py-3">
                      <p className="font-medium text-purple-700">#{b.id}</p>
                      <p className="text-xs text-gray-400">{b.package.split(" - ")[0]}</p>
                    </td>
                    <td className="px-4 py-3">
                      {b.name}
                      <p className="text-xs text-gray-400">+91 {b.contact}</p>
                    </td>
                    <td className="px-4 py-3">{bookingDates(b)}</td>
                    <td className="px-4 py-3">{rupees(b.paidAmount)}</td>
                    <td className="px-4 py-3 font-semibold text-[#c58c00]">{rupees(bookingDue(b))}</td>
                    <td className="px-4 py-3">
                      <button onClick={() => setRecording(b)} className="bg-green-600 text-white text-xs px-3 py-1.5 rounded-lg">
                        Cash received
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {tab === "all" && (
        <>
          <div className="flex flex-col lg:flex-row lg:items-center gap-3 mb-4">
            <SearchBox value={search} onChange={setSearch} placeholder="Search customer, booking #, UTR..." />
            <Pills options={["All", "Paid", "Submitted", "Rejected", "UPI", "Cash"]} value={filter} onChange={setFilter} />
          </div>
          <Card className="overflow-x-auto">
            {payments.loading ? (
              <Spinner />
            ) : shown.length === 0 ? (
              <Empty icon={<CreditCard size={40} />} text="No payment records yet" />
            ) : (
              <table className="w-full text-sm min-w-[900px]">
                <thead className="bg-purple-50 text-gray-500 text-left">
                  <tr>
                    {["ID", "Customer", "Booking", "Mode", "Type", "Amount", "Date", "Reference", "Status"].map((h) => (
                      <th key={h} className="px-4 py-3 font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((p) => (
                    <tr key={p.id} className="border-t">
                      <td className="px-4 py-3 text-purple-700 font-medium">PAY{String(p.id).padStart(4, "0")}</td>
                      <td className="px-4 py-3">{p.name}</td>
                      <td className="px-4 py-3">
                        #{p.booking_id} · {p.eventType}
                      </td>
                      <td className="px-4 py-3">{p.method}</td>
                      <td className="px-4 py-3">{TYPE[p.type] || p.type}</td>
                      <td className="px-4 py-3 font-medium">{rupees(p.amount)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{niceDate(p.paid_at || p.submitted_at || p.created_at)}</td>
                      <td className="px-4 py-3 text-xs text-gray-500 font-mono">{p.utr || p.razorpay_payment_id || p.note || "—"}</td>
                      <td className="px-4 py-3">
                        <Badge tone={p.status === "Paid" ? "Paid" : p.status}>{p.status === "Submitted" ? "Verifying" : p.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </>
      )}

      {recording && (
        <RecordPayment
          booking={recording === true ? null : recording}
          bookings={bookings.data}
          onClose={() => setRecording(null)}
          onSaved={reloadAll}
        />
      )}
    </div>
  );
}
