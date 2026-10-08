import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Home, Package, CalendarDays, CreditCard, Bell, User, Mail, LogOut, Menu, X, ClipboardList } from "lucide-react";
import { toast } from "../utils/toast";
import { logout, isLoggedIn } from "../api";

// ✅ Left menu for the customer pages (packages, booking, payments, …)
export default function Sidebar({ active }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false); // phone: menu drawer
  const go = (path) => {
    setOpen(false);
    navigate(path);
  };
  const user = JSON.parse(localStorage.getItem("user"));

  const items = [
    { key: "home", icon: <Home size={18} />, label: "Home", path: "/" },
    { key: "packages", icon: <Package size={18} />, label: "Events & Packages", path: "/packages" },
    { key: "book", icon: <CalendarDays size={18} />, label: "Book Event", path: "/book" },
    { key: "payments", icon: <ClipboardList size={18} />, label: "My Bookings", path: "/payments" },
    { key: "mypayments", icon: <CreditCard size={18} />, label: "Payments", path: "/my-payments" },
    { key: "notifications", icon: <Bell size={18} />, label: "Notifications", path: "/notifications" },
    { key: "profile", icon: <User size={18} />, label: "My Profile", path: "/profile" },
    { key: "contact", icon: <Mail size={18} />, label: "Contact", path: "/contact" },
  ];

  const handleLogout = () => {
    logout("customer");
    toast.success("You've been logged out", "See you again soon");
    navigate("/");
  };

  return (
    <>
    {/* PHONE: top bar with menu button (the side menu slides in) */}
    <div className="lg:hidden fixed top-0 inset-x-0 z-40 h-14 bg-white/95 backdrop-blur border-b border-purple-100 flex items-center justify-between px-4">
      <button onClick={() => go("/")} className="flex items-center gap-2">
        <img src="/logo.png" alt="" className="w-8 h-8 object-contain rounded-full bg-ivory" />
        <span className="font-display text-lg font-semibold text-purple-800">
          Dhumal<span className="text-gold-700">Deco</span>
        </span>
      </button>
      <button onClick={() => setOpen(true)} className="p-2 -mr-2 text-purple-800" aria-label="Open menu">
        <Menu size={24} />
      </button>
    </div>
    {open && <div className="lg:hidden fixed inset-0 z-40 bg-black/40" onClick={() => setOpen(false)} />}

    <aside
      className={`w-64 shrink-0 bg-white border-r border-purple-100 flex flex-col h-screen top-0 left-0 z-50 fixed lg:sticky transition-transform duration-200 ${
        open ? "translate-x-0" : "-translate-x-full"
      } lg:translate-x-0`}
    >
      <button onClick={() => setOpen(false)} className="lg:hidden absolute top-4 right-3 p-2 text-ink/50" aria-label="Close menu">
        <X size={20} />
      </button>
      {/* LOGO */}
      <button onClick={() => go("/")} className="flex items-center gap-3 px-6 py-6">
        <img src="/logo.png" alt="" className="w-10 h-10 object-contain rounded-full bg-ivory shadow-sm" />
        <div className="text-left leading-tight">
          <p className="font-display text-lg font-semibold text-purple-800">
            Dhumal<span className="text-gold-700">Deco</span>
          </p>
          <p className="text-[10px] uppercase tracking-[0.2em] text-ink/40">Event Decoration</p>
        </div>
      </button>

      {/* MENU */}
      <nav className="px-4 space-y-1 text-sm flex-1 overflow-y-auto">
        {items.map((i) => (
          <button
            key={i.key}
            onClick={() => go(i.path)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition ${
              active === i.key
                ? "bg-purple-700 text-white shadow-soft"
                : "text-ink/70 hover:bg-purple-50 hover:text-purple-800"
            }`}
          >
            {i.icon}
            {i.label}
          </button>
        ))}
      </nav>

      {/* USER */}
      {user ? (
        <div className="m-4 p-4 rounded-2xl bg-ivory border border-purple-100">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-full bg-purple-100 text-purple-800 flex items-center justify-center font-semibold">
              {user?.name?.charAt(0)}
            </span>
            <div className="min-w-0">
              <p className="text-xs text-ink/50">Logged in as</p>
              <p className="font-medium text-ink truncate">{user?.name}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="mt-3 w-full flex items-center justify-center gap-2 text-sm font-medium text-pink-700 border border-pink-200 bg-white rounded-full py-2 hover:bg-pink-50"
          >
            <LogOut size={14} /> Logout
          </button>
        </div>
      ) : isLoggedIn("admin") ? (
        <button onClick={() => go("/admin")} className="m-4 btn-primary">
          Admin Panel
        </button>
      ) : (
        <button onClick={() => go("/login")} className="m-4 btn-primary">
          Login
        </button>
      )}
    </aside>
    </>
  );
}
