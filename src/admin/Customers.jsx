import { useMemo, useState } from "react";
import { Users, UserCheck, UserPlus } from "lucide-react";
import { Card, PageHeader, SearchBox, Spinner, Empty, StatCard, Modal, Badge, rupees, niceDate, bookingDates, bookingStage, bookingTotal, useAdminData } from "./ui";

// ✅ Customers — everyone who signed up on the website, with their bookings and payments
export default function Customers() {
  const { data: customers, loading } = useAdminData("/admin/customers");
  const bookings = useAdminData("/bookings");
  const [search, setSearch] = useState("");
  const [viewing, setViewing] = useState(null);

  const shown = useMemo(() => {
    const s = search.trim().toLowerCase();
    return customers.filter((c) => !s || [c.id, c.name, c.email, c.phone].some((v) => String(v || "").toLowerCase().includes(s)));
  }, [customers, search]);

  const month = new Date().toISOString().slice(0, 7);
  const withBookings = customers.filter((c) => Number(c.bookings) > 0).length;
  const newThisMonth = customers.filter((c) => String(c.created_at || "").slice(0, 7) === month).length;
  const theirBookings = viewing ? bookings.data.filter((b) => b.email === viewing.email) : [];

  return (
    <div>
      <PageHeader title="Customers" subtitle="Everyone who has an account on the website" />

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        <StatCard icon={<Users size={18} className="text-purple-700" />} label="Total customers" value={customers.length} />
        <StatCard icon={<UserCheck size={18} className="text-purple-700" />} label="Have booked" value={withBookings} />
        <StatCard icon={<UserPlus size={18} className="text-purple-700" />} label="New this month" value={newThisMonth} />
      </div>

      <div className="mb-4">
        <SearchBox value={search} onChange={setSearch} placeholder="Search name, email, phone..." />
      </div>

      <Card className="overflow-x-auto">
        {loading ? (
          <Spinner />
        ) : shown.length === 0 ? (
          <Empty icon={<Users size={40} />} text={customers.length ? "No customer matches your search" : "No customers yet"} />
        ) : (
          <table className="w-full text-sm min-w-[850px]">
            <thead className="bg-purple-50 text-gray-500 text-left">
              <tr>
                {["ID", "Customer", "Phone", "Bookings", "Total paid", "Last event", "Joined", ""].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((c, i) => (
                <tr key={c.id} className={`border-t ${i % 2 ? "bg-purple-50/40" : ""}`}>
                  <td className="px-4 py-3 text-purple-700 font-medium">#{c.id}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{c.name}</p>
                    <p className="text-xs text-gray-400">{c.email}</p>
                  </td>
                  <td className="px-4 py-3">{c.phone ? `+91 ${c.phone}` : "—"}</td>
                  <td className="px-4 py-3">
                    {c.activeBookings}
                    {Number(c.bookings) > Number(c.activeBookings) && <span className="text-xs text-gray-400"> (+{c.bookings - c.activeBookings} cancelled)</span>}
                  </td>
                  <td className="px-4 py-3">{rupees(c.totalPaid)}</td>
                  <td className="px-4 py-3">{niceDate(c.lastEvent)}</td>
                  <td className="px-4 py-3">{niceDate(c.created_at)}</td>
                  <td className="px-4 py-3">
                    {Number(c.bookings) > 0 && (
                      <button onClick={() => setViewing(c)} className="text-xs text-purple-700 font-medium hover:underline">
                        View bookings
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {viewing && (
        <Modal title={`${viewing.name}'s bookings`} onClose={() => setViewing(null)} wide>
          <p className="text-sm text-gray-500 mb-3">
            {viewing.email} · {viewing.phone ? `+91 ${viewing.phone}` : "no phone"}
          </p>
          <div className="divide-y">
            {theirBookings.map((b) => (
              <div key={b.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium">
                    #{b.id} · {b.eventType} · {b.package.split(" - ")[0]}
                  </p>
                  <p className="text-xs text-gray-500">
                    {bookingDates(b)} · {b.venue} · paid {rupees(b.paidAmount)} of {rupees(bookingTotal(b))}
                  </p>
                </div>
                <Badge>{bookingStage(b)}</Badge>
              </div>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}
