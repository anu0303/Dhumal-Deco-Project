import { useEffect, useState } from "react";
import Sidebar from "../components/Sidebar";
import {
  CheckCircle,
  Mail,
  Clock,
  CalendarDays,
  BellRing,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import { API as BASE, authFetch } from "../api";
const API = `${BASE}/notifications`;

// 🎨 Look of each notification type
const STYLES = {
  Booking: {
    color: "border-blue-400 bg-blue-50",
    icon: <CalendarDays className="text-blue-500 w-5 h-5" />,
  },
  Payment: {
    color: "border-green-400 bg-green-50",
    icon: <CheckCircle className="text-green-500 w-5 h-5" />,
  },
  PaymentDue: {
    color: "border-yellow-400 bg-yellow-50",
    icon: <Clock className="text-yellow-500 w-5 h-5" />,
  },
  Reminder: {
    color: "border-purple-400 bg-purple-50",
    icon: <BellRing className="text-purple-500 w-5 h-5" />,
  },
};

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);

  const user = JSON.parse(localStorage.getItem("user"));
  const navigate = useNavigate();

  const getTimeAgo = (date) => {
    if (!date) return "Just now";

    const diff = Math.floor((new Date() - new Date(date)) / 1000);

    if (diff < 60) return "Just now";
    if (diff < 3600) return `${Math.floor(diff / 60)} mins ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} hrs ago`;
    return `${Math.floor(diff / 86400)} days ago`;
  };

  const getSection = (date) => {
    const d = new Date(date);
    const now = new Date();

    const yesterday = new Date();
    yesterday.setDate(now.getDate() - 1);

    if (d.toDateString() === now.toDateString()) return "Today";
    if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
    return "Earlier";
  };

  useEffect(() => {
    if (!user) return;

    const fetchData = () => {
      authFetch(`${API}/mine`)
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) setNotifications(data);
        })
        .catch(() => {});
    };

    fetchData();

    // 🔥 near real-time: check for new notifications every 5 seconds
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, []);

  const markAsRead = (id) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n))
    );
    authFetch(`${API}/${id}/read`, { method: "PUT" }).catch(() => {});
  };

  const markAll = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
    authFetch(`${API}/mine/read-all`, { method: "PUT" }).catch(() => {});
  };

  const unread = notifications.filter((n) => !n.is_read).length;
  const sections = ["Today", "Yesterday", "Earlier"];

  return (
    <div className="min-h-screen bg-ivory flex">
      <Sidebar active="notifications" />

      <div className="flex-1 min-w-0 px-4 sm:px-8 pt-20 pb-10 lg:p-10">

        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-xl font-semibold">
              Notification History
            </h2>
            <p className="text-gray-500 text-sm">
              Updates about your bookings and payments
            </p>
          </div>

          <button
            onClick={markAll}
            className="text-purple-600 text-sm"
          >
            Mark all as read
          </button>
        </div>

        <div className="bg-purple-100 text-purple-700 px-4 py-3 rounded-lg mb-6 text-sm flex items-center gap-2">
          <Mail className="w-4 h-4" />
          <span>
            All updates are emailed to <b>{user?.email}</b>. You have {unread} unread{" "}
            {unread === 1 ? "update" : "updates"} here.
          </span>
        </div>

        {notifications.length === 0 && (
          <div className="flex flex-col items-center justify-center h-64 text-gray-400">
            <p className="text-lg font-medium">No notifications yet</p>
            <p className="text-sm">Book an event to get started</p>
          </div>
        )}

        {sections.map((sec) => {
          const filtered = notifications.filter(
            (n) => getSection(n.created_at) === sec
          );

          if (filtered.length === 0) return null;

          return (
            <div key={sec} className="mb-6">
              <h3 className="text-sm font-semibold text-gray-500 mb-3">
                {sec}
              </h3>

              <div className="space-y-4">
                {filtered.map((n) => {
                  const style = STYLES[n.type] || STYLES.Booking;

                  return (
                    <div
                      key={n.id}
                      onClick={() => {
                        markAsRead(n.id);
                        navigate("/payments");
                      }}
                      className={`cursor-pointer border-l-4 p-4 rounded-lg shadow-sm bg-white ${style.color} ${
                        !n.is_read ? "" : "opacity-60"
                      }`}
                    >
                      <div className="flex justify-between items-start">

                        <div className="flex gap-3 items-start">
                          <div className="mt-1 relative">
                            {style.icon}
                            {!n.is_read && (
                              <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full"></span>
                            )}
                          </div>

                          <div>
                            <h3 className="font-medium">{n.title}</h3>
                            <p className="text-gray-500 text-sm mt-1">
                              {n.message}
                            </p>
                          </div>
                        </div>

                        <span className="text-xs text-gray-400 whitespace-nowrap ml-4">
                          {getTimeAgo(n.created_at)}
                        </span>

                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

      </div>
    </div>
  );
}
