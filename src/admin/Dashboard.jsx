import { useNavigate, useOutletContext } from "react-router-dom";
import { Card, StatCard, rupees, niceDate, bookingDates, Badge, bookingStage, Spinner, useAdminData } from "./ui";

// ✅ Dashboard — today's picture of the business, straight from the database
export default function Dashboard() {
  const navigate = useNavigate();
  const { notifs = [] } = useOutletContext() || {};
  const { data: d, loading } = useAdminData("/admin/dashboard", null);

  if (loading || !d) return <Spinner />;

  const quick = [
    { label: "Verify UPI payments", to: "/admin/payments", badge: d.upiToVerify },
    { label: "Custom requests", to: "/admin/custom", badge: d.newRequests },
    { label: "Add phone booking", to: "/admin/bookings?add=1" },
    { label: "Calendar", to: "/admin/calendar" },
    { label: "Reports", to: "/admin/reports" },
    { label: "Inventory", to: "/admin/inventory" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Dhumal Decorator</p>
        <h1 className="font-display text-3xl text-purple-900 mt-1">Welcome back</h1>
        <p className="text-sm text-ink/60">Here's what's happening in your business today.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard label="Registered customers" value={d.customers} />
        <StatCard label="Upcoming bookings" value={d.upcomingBookings} />
        <StatCard label="Payments pending" value={d.pendingPayments} hint={d.upiToVerify ? `${d.upiToVerify} UPI to verify` : null} />
        <StatCard label="Revenue this month" value={rupees(d.revenueThisMonth)} hint={`${rupees(d.revenueTotal)} all time`} />
      </div>

      <Card className="p-5">
        <p className="font-display text-lg text-purple-900 mb-3">Quick Actions</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {quick.map((a) => (
            <button key={a.label} onClick={() => navigate(a.to)} className="relative flex items-center gap-2 p-3 rounded-xl border border-purple-100 hover:border-purple-700 hover:bg-purple-50 text-sm font-medium text-left">
              {a.label}
              {a.badge > 0 && <span className="absolute -top-2 -right-2 bg-pink-500 text-white text-xs font-bold px-1.5 min-w-5 h-5 rounded-full flex items-center justify-center">{a.badge}</span>}
            </button>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5 min-w-0">
          <p className="font-display text-lg text-purple-900 mb-3">
            Upcoming Events
          </p>
          {d.upcoming.length === 0 ? (
            <p className="text-sm text-gray-400 py-6 text-center">No upcoming events yet</p>
          ) : (
            <div className="divide-y">
              {d.upcoming.map((b) => (
                <div key={b.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium truncate">
                      {b.name} · {b.eventType}
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      {bookingDates(b)} · {b.venue}
                    </p>
                  </div>
                  <span className="shrink-0">
                    <Badge>{bookingStage(b)}</Badge>
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 min-w-0">
          <p className="font-display text-lg text-purple-900 mb-3">
            Pending Payments
          </p>
          {d.pendingList.length === 0 ? (
            <p className="text-sm text-gray-400 py-6 text-center">Nothing pending</p>
          ) : (
            <div className="divide-y">
              {d.pendingList.map((b) => (
                <div key={b.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{b.name}</p>
                    <p className="text-xs text-gray-500 truncate">
                      #{b.id} · {b.eventType} · {niceDate(b.date)} · {b.paymentMethod}
                    </p>
                  </div>
                  <p className="font-semibold text-gold-700 whitespace-nowrap">{rupees(b.due)}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card className="p-5">
        <p className="font-display text-lg text-purple-900 mb-3">
          Recent Notifications
        </p>
        {notifs.length === 0 ? (
          <p className="text-sm text-gray-400">No notifications yet</p>
        ) : (
          notifs.slice(0, 4).map((n) => (
            <div key={n.id} className="flex gap-3 py-2">
              <span className="w-2 h-2 rounded-full bg-purple-700 mt-2 shrink-0" />
              <div>
                <p className="text-sm">{n.message}</p>
                <p className="text-xs text-gray-400">{new Date(n.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>
              </div>
            </div>
          ))
        )}
      </Card>
    </div>
  );
}
