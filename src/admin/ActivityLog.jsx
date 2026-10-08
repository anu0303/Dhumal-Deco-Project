import { useMemo, useState } from "react";
import { History } from "lucide-react";
import { Card, PageHeader, Pills, SearchBox, Spinner, Empty, useAdminData, downloadCSV, PrimaryButton } from "./ui";

const GROUPS = [
  ["All", "All"],
  ["payment", "Payments"],
  ["booking", "Bookings"],
  ["package", "Packages & designs"],
  ["inventory", "Inventory"],
  ["login", "Logins"],
];
const groupOf = (a) =>
  /payment/i.test(a.action) ? "payment"
  : /package|design/i.test(a.action) ? "package"
  : /inventory|staff|vehicle|item|assign/i.test(a.action) ? "inventory"
  : /Logged in/i.test(a.action) ? "login"
  : "booking";

// ✅ Activity Log — a permanent record of every action taken in the admin panel
export default function ActivityLog() {
  const { data: rows, loading } = useAdminData("/admin/activity");
  const [group, setGroup] = useState("All");
  const [search, setSearch] = useState("");

  const shown = useMemo(() => {
    const s = search.trim().toLowerCase();
    return rows.filter(
      (a) => (group === "All" || groupOf(a) === group) && (!s || [a.action, a.details, a.target_id].some((v) => String(v || "").toLowerCase().includes(s)))
    );
  }, [rows, group, search]);

  // Group by day for easy reading
  const days = useMemo(() => {
    const m = new Map();
    shown.forEach((a) => {
      const day = new Date(a.created_at).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
      if (!m.has(day)) m.set(day, []);
      m.get(day).push(a);
    });
    return [...m.entries()];
  }, [shown]);

  return (
    <div>
      <PageHeader
        title="Activity Log"
        subtitle="Every change made in the admin panel — who did what, and when"
        action={
          <PrimaryButton
            onClick={() =>
              downloadCSV(
                "activity-log.csv",
                shown.map((a) => ({ date: new Date(a.created_at).toLocaleString("en-IN"), action: a.action, booking_or_item: a.target_id ? `${a.target_type} #${a.target_id}` : "", details: a.details, by: a.admin_email }))
              )
            }
          >
            Export CSV
          </PrimaryButton>
        }
      />
      <div className="flex flex-col lg:flex-row lg:items-center gap-3 mb-5">
        <SearchBox value={search} onChange={setSearch} placeholder="Search action, booking #, name..." />
        <Pills options={GROUPS} value={group} onChange={setGroup} />
      </div>

      {loading ? (
        <Spinner />
      ) : days.length === 0 ? (
        <Card>
          <Empty icon={<History size={40} />} text="No activity yet" />
        </Card>
      ) : (
        <div className="space-y-6">
          {days.map(([day, items]) => (
            <div key={day}>
              <p className="eyebrow mb-2">{day}</p>
              <Card className="divide-y divide-purple-50">
                {items.map((a) => (
                  <div key={a.id} className="flex gap-4 px-5 py-3">
                    <span className="text-xs text-ink/50 w-16 shrink-0 pt-0.5">
                      {new Date(a.created_at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink">
                        {a.action}
                        {a.target_type === "booking" && a.target_id ? <span className="text-purple-700"> · Booking #{a.target_id}</span> : null}
                      </p>
                      {a.details && <p className="text-sm text-ink/60 break-words">{a.details}</p>}
                      <p className="text-[11px] text-ink/40">by {a.admin_email || "admin"}</p>
                    </div>
                  </div>
                ))}
              </Card>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
