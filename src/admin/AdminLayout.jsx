import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useNavigate, Link } from "react-router-dom";
import { toast } from "../utils/toast";
import {
  LayoutGrid,
  CalendarCheck,
  CalendarDays,
  PenLine,
  CreditCard,
  Users,
  Package2,
  Images,
  Box,
  BarChart3,
  Bell,
  LogOut,
  Globe,
  Menu,
  X,
  FileText,
  History,
} from "lucide-react";
import { API, adminFetch, logout } from "../api";

// ✅ Admin panel frame (sidebar + header) — Samiksha's design, connected to the real database
export default function AdminLayout() {
  const navigate = useNavigate();
  const admin = JSON.parse(localStorage.getItem("admin") || "{}");
  const [counts, setCounts] = useState({});
  const [notifs, setNotifs] = useState([]);
  const [showBell, setShowBell] = useState(false);
  const [showLogout, setShowLogout] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const seen = useRef(null);
  const bellRef = useRef(null);
  const logoutRef = useRef(null);

  // Badges + notifications, refreshed every 15 s (new ones pop up as a toast)
  const refresh = () => {
    adminFetch(`${API}/admin/dashboard`)
      .then((r) => r.json())
      .then((d) => !d.error && setCounts(d))
      .catch(() => {});
    adminFetch(`${API}/notifications/admin`)
      .then((r) => r.json())
      .then((rows) => {
        if (!Array.isArray(rows)) return;
        if (seen.current) {
          rows
            .filter((n) => !seen.current.has(n.id) && !n.is_read)
            .forEach((n) => (n.type === "Payment" ? toast.success(`${n.message}`) : toast.info(`${n.message}`)));
        }
        seen.current = new Set(rows.map((n) => n.id));
        setNotifs(rows);
      })
      .catch(() => {});
  };

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 15000);
    const close = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) setShowBell(false);
      if (logoutRef.current && !logoutRef.current.contains(e.target)) setShowLogout(false);
    };
    document.addEventListener("mousedown", close);
    return () => {
      clearInterval(t);
      document.removeEventListener("mousedown", close);
    };
  }, []);

  const unread = notifs.filter((n) => !n.is_read).length;

  const menu = [
    { to: "/admin", label: "Dashboard", icon: <LayoutGrid size={18} />, end: true },
    { to: "/admin/bookings", label: "Bookings", icon: <CalendarCheck size={18} /> },
    { to: "/admin/calendar", label: "Calendar", icon: <CalendarDays size={18} /> },
    { to: "/admin/custom", label: "Custom Requests", icon: <PenLine size={18} />, badge: counts.newRequests },
    { to: "/admin/payments", label: "Payments", icon: <CreditCard size={18} />, badge: counts.upiToVerify },
    { to: "/admin/customers", label: "Customers", icon: <Users size={18} /> },
    { to: "/admin/packages", label: "Events & Packages", icon: <Package2 size={18} /> },
    { to: "/admin/designs", label: "Our Designs", icon: <Images size={18} /> },
    { to: "/admin/inventory", label: "Inventory", icon: <Box size={18} /> },
    { to: "/admin/reports", label: "Reports", icon: <BarChart3 size={18} /> },
    { to: "/admin/activity", label: "Activity Log", icon: <History size={18} /> },
  ];

  const doLogout = () => {
    logout("admin");
    toast.success("You've been logged out");
    navigate("/login");
  };

  const markAllRead = () => {
    setNotifs((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
    adminFetch(`${API}/notifications/admin/read-all`, { method: "PUT" }).catch(() => {});
  };

  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

  return (
    <div className="min-h-screen bg-ivory text-ink">
      {/* SIDEBAR */}
      {menuOpen && <div className="lg:hidden fixed inset-0 bg-black/40 z-40" onClick={() => setMenuOpen(false)} />}
      <aside
        className={`w-[240px] bg-white border-r border-purple-100 flex flex-col justify-between fixed left-0 top-0 h-screen z-50 transition-transform ${
          menuOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0`}
      >
        <div className="overflow-y-auto">
          <div className="p-5 border-b border-purple-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img src="/logo.png" alt="" className="w-10 h-10 rounded-full shadow-sm" />
              <div className="leading-tight">
                <p className="font-display text-lg font-semibold text-purple-800">
                  Dhumal<span className="text-gold-700">Deco</span>
                </p>
                <p className="text-[10px] uppercase tracking-[0.2em] text-ink/40">Admin Panel</p>
              </div>
            </div>
            <button className="lg:hidden p-1 text-gray-400" onClick={() => setMenuOpen(false)} aria-label="Close menu">
              <X size={20} />
            </button>
          </div>

          <nav className="p-3">
            {menu.map((m) => (
              <NavLink
                key={m.to}
                to={m.to}
                end={m.end}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-2.5 rounded-xl mb-1 text-sm transition ${
                    isActive ? "bg-purple-700 text-white shadow-soft" : "text-ink/70 hover:bg-purple-50 hover:text-purple-800"
                  }`
                }
              >
                {m.icon}
                <span className="flex-1">{m.label}</span>
                {m.badge > 0 && <span className="bg-pink-500 text-white text-xs font-bold px-1.5 min-w-5 h-5 rounded-full flex items-center justify-center">{m.badge}</span>}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="p-3 border-t border-purple-100 relative" ref={logoutRef}>
          <Link to="/" className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm text-ink/70 hover:bg-purple-50 hover:text-purple-800">
            <Globe size={18} /> View website
          </Link>
          <button onClick={() => setShowLogout((v) => !v)} className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm text-pink-700 hover:bg-pink-50">
            <LogOut size={18} /> Logout
          </button>
          {showLogout && (
            <div className="absolute bottom-16 left-3 right-3 bg-white border rounded-xl shadow-lg p-3">
              <p className="text-sm text-gray-600 mb-2">Log out of the admin panel?</p>
              <button onClick={doLogout} className="w-full bg-pink-600 text-white text-sm py-2 rounded-full">
                Confirm Logout
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* MAIN */}
      <div className="lg:ml-[240px] min-h-screen flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-purple-100 px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button className="lg:hidden p-2 -ml-2 text-gray-700" onClick={() => setMenuOpen(true)} aria-label="Open menu">
              <Menu size={22} />
            </button>
            <p className="text-sm text-ink/60 truncate">{today}</p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative" ref={bellRef}>
              <button onClick={() => setShowBell((v) => !v)} className="relative p-2 rounded-xl hover:bg-gray-100" aria-label="Notifications">
                <Bell size={20} />
                {unread > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-pink-500 text-white text-[10px] font-bold min-w-4 h-4 px-1 rounded-full flex items-center justify-center">
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </button>
              {showBell && (
                <div className="absolute right-0 mt-2 w-[320px] max-w-[90vw] bg-white border border-purple-100 rounded-2xl shadow-xl overflow-hidden">
                  <div className="flex justify-between items-center px-4 py-3 border-b">
                    <p className="font-semibold text-sm">Notifications</p>
                    {unread > 0 && (
                      <button onClick={markAllRead} className="text-xs text-purple-700">
                        Mark all read
                      </button>
                    )}
                  </div>
                  {notifs.length === 0 ? (
                    <p className="text-sm text-gray-400 p-4">No notifications yet</p>
                  ) : (
                    notifs.slice(0, 5).map((n) => (
                      <div key={n.id} className={`flex gap-3 px-4 py-3 border-b last:border-0 ${n.is_read ? "" : "bg-purple-50"}`}>
                        <FileText size={16} className="text-purple-700 mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{n.title}</p>
                          <p className="text-xs text-gray-500 line-clamp-2">{n.message}</p>
                        </div>
                      </div>
                    ))
                  )}
                  <button
                    onClick={() => {
                      setShowBell(false);
                      navigate("/admin/notifications");
                    }}
                    className="w-full text-sm text-purple-700 font-medium py-3 hover:bg-purple-50"
                  >
                    View All Notifications
                  </button>
                </div>
              )}
            </div>

            <div className="hidden sm:flex items-center gap-2 bg-ivory rounded-full pl-1.5 pr-4 py-1.5 border border-purple-100">
              <div className="w-8 h-8 rounded-full bg-purple-100 text-purple-800 flex items-center justify-center text-sm font-bold">
                {(admin.name || "A").charAt(0)}
              </div>
              <div className="leading-tight">
                <p className="text-sm font-medium">{admin.name || "Admin"}</p>
                <p className="text-xs text-gray-500">admin</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <Outlet context={{ counts, refreshCounts: refresh, notifs, setNotifs }} />
        </main>
      </div>
    </div>
  );
}
