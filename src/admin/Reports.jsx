import { useMemo, useState } from "react";
import { Download, ClipboardList, CheckCircle2, Clock3, XCircle, Wallet, Hourglass, Smartphone, Banknote } from "lucide-react";
import { Card, PageHeader, Pills, Spinner, Badge, StatCard, PrimaryButton, rupees, niceDate, bookingStage, bookingTotal, bookingDue, todayISO, useAdminData, downloadCSV } from "./ui";

// Brand colours: plum, gold, terracotta…
const COLORS = ["#5E2E4A", "#C9A24B", "#DC7B6A", "#8E4F72", "#8F6F27", "#AE4B3C", "#B07494"];

// Horizontal bar chart
const Bars = ({ data, money = false }) => {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="space-y-2">
      {data.map((d, i) => (
        <div key={d.label} className="flex items-center gap-3 text-sm">
          <span className="w-28 shrink-0 truncate text-gray-600">{d.label}</span>
          <div className="flex-1 bg-gray-100 rounded-full h-6 overflow-hidden">
            <div className="h-6 rounded-full" style={{ width: `${(d.value / max) * 100}%`, background: d.color || COLORS[0], minWidth: d.value ? 6 : 0 }} />
          </div>
          <span className="w-24 text-right font-medium">{money ? rupees(d.value) : d.value}</span>
        </div>
      ))}
    </div>
  );
};

// Donut chart
const Donut = ({ data }) => {
  const total = data.reduce((s, d) => s + d.value, 0);
  let angle = 0;
  const arcs = data
    .filter((d) => d.value > 0)
    .map((d, i) => {
      const start = angle;
      angle += (d.value / total) * 360;
      return { ...d, start, end: angle, color: d.color || COLORS[i] };
    });
  const point = (a, r) => [50 + r * Math.sin((a * Math.PI) / 180), 50 - r * Math.cos((a * Math.PI) / 180)];
  return (
    <div className="flex items-center gap-6 flex-wrap">
      <svg viewBox="0 0 100 100" className="w-40 h-40 shrink-0">
        {total === 0 ? (
          <circle cx="50" cy="50" r="40" fill="none" stroke="#eee" strokeWidth="16" />
        ) : arcs.length === 1 ? (
          <circle cx="50" cy="50" r="40" fill="none" stroke={arcs[0].color} strokeWidth="16" />
        ) : (
          arcs.map((a) => {
            const [x1, y1] = point(a.start, 40);
            const [x2, y2] = point(a.end, 40);
            return (
              <path key={a.label} d={`M ${x1} ${y1} A 40 40 0 ${a.end - a.start > 180 ? 1 : 0} 1 ${x2} ${y2}`} fill="none" stroke={a.color} strokeWidth="16" />
            );
          })
        )}
        <text x="50" y="54" textAnchor="middle" className="fill-gray-700" style={{ fontSize: 14, fontWeight: 700 }}>
          {total}
        </text>
      </svg>
      <div className="space-y-1.5 text-sm">
        {data.map((d, i) => (
          <p key={d.label} className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full" style={{ background: d.color || COLORS[i] }} /> {d.label}: <b>{d.value}</b>
          </p>
        ))}
      </div>
    </div>
  );
};

// Vertical bars (monthly revenue)
const Columns = ({ data }) => {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex items-end gap-2 h-56 pt-6">
      {data.map((d) => (
        <div key={d.label} className="flex-1 flex flex-col items-center justify-end h-full group">
          <span className="text-[10px] text-gray-500 mb-1 opacity-0 group-hover:opacity-100 whitespace-nowrap">{rupees(d.value)}</span>
          <div className="w-full max-w-[36px] rounded-t-md bg-purple-700" style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 4 : 0 }} />
          <span className="text-[11px] text-gray-500 mt-1">{d.label}</span>
        </div>
      ))}
    </div>
  );
};

// ✅ Reports — business overview from the real bookings, payments and inventory
export default function Reports() {
  const [tab, setTab] = useState("bookings");
  const bookings = useAdminData("/bookings");
  const payments = useAdminData("/admin/payments");
  const items = useAdminData("/admin/inventory/items");

  const b = bookings.data;
  const paid = payments.data.filter((p) => p.status === "Paid");

  const byEvent = useMemo(() => {
    const m = {};
    b.filter((x) => x.status !== "Cancelled").forEach((x) => (m[x.eventType] = (m[x.eventType] || 0) + 1));
    return Object.entries(m)
      .sort((a, c) => c[1] - a[1])
      .map(([label, value], i) => ({ label, value, color: COLORS[i % COLORS.length] }));
  }, [b]);

  const stages = useMemo(() => {
    const groups = { Confirmed: 0, Pending: 0, Completed: 0, Cancelled: 0 };
    b.forEach((x) => {
      const s = bookingStage(x);
      if (s === "Paid" || s === "Confirmed") groups.Confirmed++;
      else if (s === "Completed") groups.Completed++;
      else if (s === "Cancelled" || s === "Declined" || s === "Expired") groups.Cancelled++;
      else groups.Pending++;
    });
    return [
      { label: "Confirmed", value: groups.Confirmed, color: "#5E2E4A" },
      { label: "Pending", value: groups.Pending, color: "#C9A24B" },
      { label: "Completed", value: groups.Completed, color: "#B07494" },
      { label: "Cancelled", value: groups.Cancelled, color: "#DC7B6A" },
    ];
  }, [b]);

  // Last 12 months of money received
  const monthly = useMemo(() => {
    const now = new Date();
    const months = Array.from({ length: 12 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
      return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: d.toLocaleDateString("en-IN", { month: "short" }), value: 0 };
    });
    paid.forEach((p) => {
      const m = months.find((x) => x.key === String(p.paid_at).slice(0, 7));
      if (m) m.value += Number(p.amount);
    });
    return months;
  }, [paid]);

  const revenueByEvent = useMemo(() => {
    const m = {};
    paid.forEach((p) => (m[p.eventType] = (m[p.eventType] || 0) + Number(p.amount)));
    return Object.entries(m)
      .sort((a, c) => c[1] - a[1])
      .map(([label, value], i) => ({ label, value, color: COLORS[i % COLORS.length] }));
  }, [paid]);

  const collected = paid.reduce((s, p) => s + Number(p.amount), 0);
  const due = b.filter((x) => x.status !== "Cancelled" && (!x.quoteStatus || x.quoteStatus === "Accepted")).reduce((s, x) => s + bookingDue(x), 0);
  const upiShare = paid.filter((p) => p.method === "UPI").reduce((s, p) => s + Number(p.amount), 0);

  const today = todayISO();
  const reusable = items.data.filter((i) => i.category === "reusable");
  const consumable = items.data.filter((i) => i.category === "consumable");
  const inUseSoon = (i) =>
    (i.assignments || []).filter((a) => a.date >= today && a.bookingStatus !== "Cancelled").reduce((s, a) => Math.max(s, a.qty), 0);

  const exportTab = () => {
    if (tab === "bookings")
      downloadCSV(
        "bookings.csv",
        b.map((x) => ({ id: x.id, customer: x.name, phone: x.contact, email: x.email, event: x.eventType, package: x.package, date: x.date, venue: x.venue, guests: x.guests, total: bookingTotal(x), paid: x.paidAmount, method: x.paymentMethod, status: bookingStage(x) }))
      );
    else if (tab === "payments")
      downloadCSV(
        "payments.csv",
        payments.data.map((p) => ({ id: `PAY${p.id}`, booking: p.booking_id, customer: p.name, event: p.eventType, mode: p.method, type: p.type, amount: p.amount, status: p.status, reference: p.utr || p.razorpay_payment_id || "", date: String(p.paid_at || p.submitted_at || "").slice(0, 10) }))
      );
    else
      downloadCSV(
        "inventory.csv",
        items.data.map((i) => ({ item: i.name, category: i.category, total: i.total, available: i.available, unit: i.unit, upcoming_assignments: (i.assignments || []).filter((a) => a.date >= today).length }))
      );
  };

  if (bookings.loading || payments.loading || items.loading) return <Spinner />;

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle="Business overview and analytics"
        action={
          <PrimaryButton onClick={exportTab}>
            <Download size={16} /> Export CSV
          </PrimaryButton>
        }
      />
      <div className="mb-5">
        <Pills options={[["bookings", "Bookings"], ["payments", "Payments"], ["inventory", "Inventory Usage"]]} value={tab} onChange={setTab} />
      </div>

      {tab === "bookings" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard icon={<ClipboardList size={18} />} label="Total bookings" value={b.length} />
            <StatCard icon={<CheckCircle2 size={18} />} label="Confirmed" value={stages[0].value} />
            <StatCard icon={<Clock3 size={18} />} label="Pending" value={stages[1].value} />
            <StatCard icon={<XCircle size={18} />} label="Cancelled" value={stages[3].value} />
          </div>
          <div className="grid lg:grid-cols-3 gap-6">
            <Card className="p-5 lg:col-span-2">
              <p className="font-display text-lg text-purple-900 mb-4">Bookings by event type</p>
              {byEvent.length ? <Bars data={byEvent} /> : <p className="text-sm text-gray-400">No bookings yet</p>}
            </Card>
            <Card className="p-5">
              <p className="font-display text-lg text-purple-900 mb-4">Booking status</p>
              <Donut data={stages} />
            </Card>
          </div>
          <Card className="overflow-x-auto">
            <p className="font-display text-lg text-purple-900 p-5 pb-2">All bookings</p>
            <table className="w-full text-sm min-w-[760px]">
              <thead className="bg-purple-50 text-gray-500 text-left">
                <tr>
                  {["ID", "Customer", "Event", "Date", "Guests", "Amount", "Status"].map((h) => (
                    <th key={h} className="px-4 py-3 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.map((x) => (
                  <tr key={x.id} className="border-t">
                    <td className="px-4 py-2.5 text-purple-700">#{x.id}</td>
                    <td className="px-4 py-2.5">{x.name}</td>
                    <td className="px-4 py-2.5">{x.eventType}</td>
                    <td className="px-4 py-2.5">{niceDate(x.date)}</td>
                    <td className="px-4 py-2.5">{x.guests}</td>
                    <td className="px-4 py-2.5">{rupees(bookingTotal(x))}</td>
                    <td className="px-4 py-2.5">
                      <Badge>{bookingStage(x)}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {tab === "payments" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard icon={<Wallet size={18} />} label="Total collected" value={rupees(collected)} />
            <StatCard icon={<Hourglass size={18} />} label="Still to collect" value={rupees(due)} />
            <StatCard icon={<Smartphone size={18} />} label="Received by UPI" value={rupees(upiShare)} />
            <StatCard icon={<Banknote size={18} />} label="Received in cash" value={rupees(collected - upiShare)} />
          </div>
          <div className="grid lg:grid-cols-3 gap-6">
            <Card className="p-5 lg:col-span-2">
              <p className="font-display text-lg text-purple-900">Monthly revenue (last 12 months)</p>
              <Columns data={monthly} />
            </Card>
            <Card className="p-5">
              <p className="font-display text-lg text-purple-900 mb-4">Revenue by event</p>
              {revenueByEvent.length ? <Bars data={revenueByEvent} money /> : <p className="text-sm text-gray-400">No payments yet</p>}
            </Card>
          </div>
        </div>
      )}

      {tab === "inventory" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="p-5">
            <p className="font-display text-lg text-purple-900 mb-4">Reusable items — owned vs. needed for upcoming bookings</p>
            {reusable.length === 0 ? (
              <p className="text-sm text-gray-400">No reusable items added</p>
            ) : (
              <div className="space-y-3">
                {reusable.map((i) => {
                  const need = inUseSoon(i);
                  const pct = i.total ? Math.round((need / i.total) * 100) : 0;
                  return (
                    <div key={i.id}>
                      <div className="flex justify-between text-sm">
                        <span>{i.name}</span>
                        <span className="text-gray-500">
                          {need} / {i.total} {i.unit}
                        </span>
                      </div>
                      <div className="h-2 bg-gray-100 rounded-full mt-1 overflow-hidden">
                        <div className={`h-2 rounded-full ${pct > 90 ? "bg-red-500" : pct > 65 ? "bg-yellow-500" : "bg-green-500"}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
          <Card className="p-5">
            <p className="font-display text-lg text-purple-900 mb-4">Consumable stock</p>
            {consumable.length === 0 ? (
              <p className="text-sm text-gray-400">No consumable items added</p>
            ) : (
              <div className="space-y-3">
                {consumable.map((i) => {
                  const pct = i.total ? Math.round((i.available / i.total) * 100) : 0;
                  return (
                    <div key={i.id}>
                      <div className="flex justify-between text-sm">
                        <span>
                          {i.name} {pct < 30 && <Badge tone="Low">Low</Badge>}
                        </span>
                        <span className="text-gray-500">
                          {i.available} / {i.total} {i.unit}
                        </span>
                      </div>
                      <div className="h-2 bg-gray-100 rounded-full mt-1 overflow-hidden">
                        <div className={`h-2 rounded-full ${pct < 30 ? "bg-red-500" : pct < 65 ? "bg-yellow-500" : "bg-green-500"}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
