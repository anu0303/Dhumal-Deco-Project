import { useEffect, useState } from "react";
import Sidebar from "../components/Sidebar";
import {
  CheckCircle,
  AlertCircle,
  Clock,
  CalendarDays,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [prevData, setPrevData] = useState([]); // ✅ track changes

  const user = JSON.parse(localStorage.getItem("user"));
  const navigate = useNavigate();

  const getTimeAgo = (date) => {
    if (!date) return "Just now";

    const now = new Date();
    const d = new Date(date);
    const diff = Math.floor((now - d) / 1000);

    if (diff < 60) return "Just now";
    if (diff < 3600) return `${Math.floor(diff / 60)} mins ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} hrs ago`;
    return `${Math.floor(diff / 86400)} days ago`;
  };

  const getSection = (date) => {
    const d = new Date(date);
    const now = new Date();

    const isToday = d.toDateString() === now.toDateString();

    const yesterday = new Date();
    yesterday.setDate(now.getDate() - 1);

    const isYesterday = d.toDateString() === yesterday.toDateString();

    if (isToday) return "Today";
    if (isYesterday) return "Yesterday";
    return "Earlier";
  };

  useEffect(() => {
    if (!user) return;

    const fetchData = () => {
      fetch(`http://localhost:5000/api/bookings/user/${user.email}`)
        .then((res) => res.json())
        .then((data) => {

          // ✅ only update if data changed (prevents flicker)
          if (JSON.stringify(data) === JSON.stringify(prevData)) return;

          setPrevData(data);

          let notifs = [];

          data.forEach((b) => {
            const base = {
              bookingId: b.id,
              time: getTimeAgo(b.date),
              section: getSection(b.date),
              read: false,
            };

            notifs.push({
              ...base,
              title: "Booking Submitted",
              desc: `Your ${b.eventType} event at ${b.venue} has been booked.`,
              color: "border-blue-400 bg-blue-50",
              icon: <CalendarDays className="text-blue-500 w-5 h-5" />,
            });

            if (b.paymentStatus === "Paid") {
              notifs.push({
                ...base,
                title: "Payment Successful",
                desc: `Payment for ${b.eventType} received.`,
                color: "border-green-400 bg-green-50",
                icon: <CheckCircle className="text-green-500 w-5 h-5" />,
              });
            } else if (b.paymentStatus === "Verification Pending") {
              notifs.push({
                ...base,
                title: "Verification Pending",
                desc: `Your payment for ${b.eventType} is under review.`,
                color: "border-blue-400 bg-blue-50",
                icon: <Clock className="text-blue-500 w-5 h-5" />,
              });
            } else if (b.paymentStatus === "Rejected") {
              notifs.push({
                ...base,
                title: "Payment Rejected",
                desc: `Your payment for ${b.eventType} was rejected.`,
                color: "border-red-400 bg-red-50",
                icon: <AlertCircle className="text-red-500 w-5 h-5" />,
              });
            } else {
              notifs.push({
                ...base,
                title: "Payment Pending",
                desc: `Payment for ${b.eventType} is pending.`,
                color: "border-yellow-400 bg-yellow-50",
                icon: <Clock className="text-yellow-500 w-5 h-5" />,
              });
            }
          });

          setNotifications(notifs);
        });
    };

    fetchData();

    // 🔥 faster "real-time"
    const interval = setInterval(fetchData, 3000);

    return () => clearInterval(interval);

  }, [prevData]);

  const markAsRead = (index) => {
    setNotifications((prev) =>
      prev.map((n, i) =>
        i === index ? { ...n, read: true } : n
      )
    );
  };

  const markAll = () => {
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, read: true }))
    );
  };

  const sections = ["Today", "Yesterday", "Earlier"];

  return (
    <div className="min-h-screen bg-[#f3eef7] flex">
      <Sidebar active="notifications" />

      <div className="flex-1 p-10">

        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-xl font-semibold">
              My Notifications
            </h2>
            <p className="text-gray-500 text-sm">
              Updates about your booking and payments
            </p>
          </div>

          <button
            onClick={markAll}
            className="text-purple-600 text-sm"
          >
            Mark all as read
          </button>
        </div>

        <div className="bg-purple-100 text-purple-700 px-4 py-3 rounded-lg mb-6 text-sm">
          🔔 You have {notifications.length} updates
        </div>

        {sections.map((sec) => {
          const filtered = notifications.filter(
            (n) => n.section === sec
          );

          if (filtered.length === 0) return null;

          return (
            <div key={sec} className="mb-6">
              <h3 className="text-sm font-semibold text-gray-500 mb-3">
                {sec}
              </h3>

              <div className="space-y-4">
                {filtered.map((n, i) => (
                  <div
                    key={i}
                    onClick={() => {
                      markAsRead(i);
                      navigate("/payments");
                    }}
                    className={`cursor-pointer border-l-4 p-4 rounded-lg shadow-sm bg-white ${n.color} ${
                      !n.read ? "" : "opacity-60"
                    }`}
                  >
                    <div className="flex justify-between items-start">

                      <div className="flex gap-3 items-start">
                        <div className="mt-1 relative">
                          {n.icon}
                          {!n.read && (
                            <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full"></span>
                          )}
                        </div>

                        <div>
                          <h3 className="font-medium">{n.title}</h3>
                          <p className="text-gray-500 text-sm mt-1">
                            {n.desc}
                          </p>
                        </div>
                      </div>

                      <span className="text-xs text-gray-400">
                        {n.time}
                      </span>

                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}

      </div>
    </div>
  );
}