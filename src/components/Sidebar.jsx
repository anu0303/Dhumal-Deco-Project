import { useNavigate } from "react-router-dom";
import {
  Home,
  Package,
  CalendarDays,
  CreditCard,
  Bell,
} from "lucide-react";
import { toast } from "react-toastify"; // ✅ ADD THIS

export default function Sidebar({ active }) {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user"));

  const linkClass = (name) =>
    `flex items-center gap-3 px-4 py-3 rounded-lg cursor-pointer ${
      active === name
        ? "bg-purple-100 text-purple-600 font-medium"
        : "text-gray-700 hover:text-purple-600"
    }`;

  // ✅ FIXED LOGOUT FUNCTION
  const handleLogout = () => {
    localStorage.removeItem("user"); // 🔥 important
    toast.success("Logged out successfully 👋");
    navigate("/login"); // better redirect
  };

  return (
    <div className="w-64 bg-white p-6 min-h-screen border-r flex flex-col">

      {/* LOGO */}
<div
  onClick={() => navigate("/")}
  className="flex items-center gap-3 mb-10 cursor-pointer group"
>
  <div className="relative">
    <img
      src="/logo.png"
      alt="DhumalDeco"
      className="w-11 h-11 object-contain rounded-md transition-all duration-300 group-hover:scale-110"
    />

    {/* glow */}
    <div className="absolute inset-0 rounded-md opacity-0 group-hover:opacity-100 transition duration-300 blur-sm bg-purple-300/30"></div>
  </div>

  <div>
    <h1 className="text-base font-semibold text-gray-800">
      DhumalDeco
    </h1>
    <p className="text-xs text-gray-400">
      Event Planning
    </p>
  </div>
</div>

      {/* MENU */}
      <div className="space-y-3 text-sm">

        <div onClick={() => navigate("/")} className={linkClass("home")}>
          <Home size={18} />
          Home
        </div>

        <div onClick={() => navigate("/packages")} className={linkClass("packages")}>
          <Package size={18} />
          Packages
        </div>

        <div onClick={() => navigate("/book")} className={linkClass("book")}>
          <CalendarDays size={18} />
          Book Event
        </div>

        <div onClick={() => navigate("/payments")} className={linkClass("payments")}>
          <CreditCard size={18} />
          My Payments
        </div>

        <div onClick={() => navigate("/notifications")} className={linkClass("notifications")}>
          <Bell size={18} />
          Notifications
        </div>

      </div>

      {/* USER SECTION */}
      <div className="mt-auto p-4 border-t">

        <div className="w-10 h-10 bg-purple-500 text-white flex items-center justify-center rounded-full mb-2">
          {user?.name?.charAt(0)}
        </div>

        <p className="text-sm text-gray-600">
          Logged in as
        </p>

        <h3 className="font-semibold">
          {user?.name || "User"}
        </h3>

        {/* ✅ FIXED BUTTON */}
        <button
          onClick={handleLogout}
          className="mt-2 text-red-500 text-sm cursor-pointer hover:underline"
        >
          Logout
        </button>

      </div>

    </div>
  );
}