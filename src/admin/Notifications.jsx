import { useOutletContext } from "react-router-dom";
import { Bell } from "lucide-react";
import { API, adminFetch } from "../api";
import { Card, PageHeader, Empty } from "./ui";


// ✅ Notifications — every booking, payment, quote and message (also emailed to the decorator)
export default function Notifications() {
  const { notifs = [], setNotifs } = useOutletContext() || {};

  const markRead = (id) => {
    setNotifs?.((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
    adminFetch(`${API}/notifications/${id}/read`, { method: "PUT" }).catch(() => {});
  };
  const markAll = () => {
    setNotifs?.((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
    adminFetch(`${API}/notifications/admin/read-all`, { method: "PUT" }).catch(() => {});
  };

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle="View all important updates and alerts"
        action={
          notifs.some((n) => !n.is_read) && (
            <button onClick={markAll} className="text-sm font-medium text-purple-700">
              Mark all as read
            </button>
          )
        }
      />
      <Card className="divide-y">
        {notifs.length === 0 ? (
          <Empty icon={<Bell size={40} />} text="No notifications available" />
        ) : (
          notifs.map((n) => (
            <div key={n.id} onClick={() => !n.is_read && markRead(n.id)} className={`flex gap-4 p-4 cursor-pointer ${n.is_read ? "" : "bg-purple-50"}`}>
              <span className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${n.is_read ? "bg-gray-300" : "bg-purple-700"}`} />
              <div className="flex-1 min-w-0">
                <p className={`text-sm ${n.is_read ? "text-gray-700" : "font-semibold"}`}>{n.title}</p>
                <p className="text-sm text-gray-500">{n.message}</p>
                <p className="text-xs text-gray-400 mt-1">{new Date(n.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>
              </div>
              {!n.is_read && <span className="w-2 h-2 rounded-full bg-purple-700 mt-2 shrink-0" />}
            </div>
          ))
        )}
      </Card>
    </div>
  );
}
