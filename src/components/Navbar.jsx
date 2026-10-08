import { toast } from "../utils/toast";
import { logout, isLoggedIn } from "../api";
import { useNavigate, NavLink } from "react-router-dom";
import { useState, useRef, useEffect } from "react";
import { Menu, X, ChevronDown, User, CreditCard, Bell, LogOut, ClipboardList } from "lucide-react";

// ✅ Top navigation for the public pages (home, contact)
export default function Navbar() {
  const navigate = useNavigate();
  const user = isLoggedIn() ? JSON.parse(localStorage.getItem("user")) : null;
  const isAdmin = isLoggedIn("admin"); // admin can browse the website and jump back to the admin panel

  const [profileOpen, setProfileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const dropdownRef = useRef();

  useEffect(() => {
    const onClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setProfileOpen(false);
    };
    const onScroll = () => setScrolled(window.scrollY > 10);
    document.addEventListener("click", onClick);
    window.addEventListener("scroll", onScroll);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const go = (path) => {
    setMenuOpen(false);
    setProfileOpen(false);
    navigate(path);
  };

  const handleBookClick = () => {
    setMenuOpen(false);
    if (isAdmin && !user) {
      toast.info("You're logged in as the admin. Customers book from their own account.");
      return;
    }
    if (!isLoggedIn()) navigate("/login", { state: { from: "/book" } });
    else navigate("/book");
  };

  const handleLogout = () => {
    logout("customer");
    toast.success("You've been logged out", "See you again soon");
    go("/");
  };

  // Big click area: the whole pill around the word opens the page, not just the text
  const link = ({ isActive }) =>
    `text-sm px-4 py-2.5 rounded-full transition ${
      isActive ? "text-purple-700 font-medium bg-purple-50" : "text-ink/70 hover:text-purple-700 hover:bg-purple-50"
    }`;

  return (
    <header
      className={`sticky top-0 z-50 transition ${
        scrolled ? "bg-ivory/90 backdrop-blur-md shadow-sm" : "bg-ivory"
      }`}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between px-6 py-4">
        {/* LOGO */}
        <button onClick={() => go("/")} className="flex items-center gap-3">
          <img src="/logo.png" alt="" className="w-11 h-11 object-contain rounded-full bg-white shadow-sm" />
          <div className="text-left leading-tight">
            <p className="font-display text-xl font-semibold text-purple-800">
              Dhumal<span className="text-gold-700">Deco</span>
            </p>
            <p className="text-[11px] uppercase tracking-[0.2em] text-ink/50">Event Decoration</p>
          </div>
        </button>

        {/* DESKTOP MENU */}
        <nav className="hidden lg:flex items-center gap-2">
          <NavLink to="/" end className={link}>Home</NavLink>
          <NavLink to="/packages" className={link}>Events & Packages</NavLink>
          <NavLink to="/contact" className={link}>Contact</NavLink>

          <button onClick={handleBookClick} className="btn-primary !py-2.5 !px-5 text-sm ml-3">
            Book Now
          </button>

          {user ? (
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setProfileOpen((p) => !p);
                }}
                className="flex items-center gap-2 ml-2 pl-1 pr-3 py-1 rounded-full hover:bg-purple-50"
              >
                <span className="w-9 h-9 rounded-full bg-purple-100 text-purple-800 flex items-center justify-center font-semibold">
                  {user?.name?.charAt(0)}
                </span>
                <span className="text-sm font-medium text-ink/80 max-w-[120px] truncate">{user?.name?.split(" ")[0]}</span>
                <ChevronDown size={16} className="text-ink/50" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-3 w-60 bg-white rounded-2xl shadow-soft border border-purple-100 py-2 z-50">
                  {[
                    { icon: <User size={16} />, label: "My Profile", path: "/profile" },
                    { icon: <ClipboardList size={16} />, label: "My Bookings", path: "/payments" },
                    { icon: <CreditCard size={16} />, label: "Payments", path: "/my-payments" },
                    { icon: <Bell size={16} />, label: "Notifications", path: "/notifications" },
                  ].map((i) => (
                    <button
                      key={i.path}
                      onClick={() => go(i.path)}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-ink/80 hover:bg-purple-50"
                    >
                      <span className="text-purple-600">{i.icon}</span> {i.label}
                    </button>
                  ))}
                  <div className="border-t border-purple-100 my-1" />
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-pink-700 hover:bg-pink-50"
                  >
                    <LogOut size={16} /> Logout
                  </button>
                </div>
              )}
            </div>
          ) : isAdmin ? (
            <button onClick={() => go("/admin")} className="text-sm font-medium bg-purple-100 text-purple-800 px-4 py-2 rounded-full hover:bg-purple-200">
              Admin Panel
            </button>
          ) : (
            <button onClick={() => go("/login")} className="text-sm font-medium text-purple-700 px-4 py-2.5 rounded-full hover:bg-purple-50">
              Login
            </button>
          )}
        </nav>

        {/* MOBILE TOGGLE */}
        <button className="lg:hidden p-2 -mr-2 text-purple-800" onClick={() => setMenuOpen((p) => !p)} aria-label="Menu">
          {menuOpen ? <X /> : <Menu />}
        </button>
      </div>

      {/* MOBILE MENU */}
      {menuOpen && (
        <div className="lg:hidden border-t border-purple-100 bg-ivory px-6 py-4 space-y-1">
          {[
            ["Home", "/"],
            ["Events & Packages", "/packages"],
            ["Contact", "/contact"],
            ...(user
              ? [
                  ["My Bookings", "/payments"],
                  ["Payments", "/my-payments"],
                  ["Notifications", "/notifications"],
                  ["My Profile", "/profile"],
                ]
              : isAdmin
              ? [["Admin Panel", "/admin"]]
              : [["Login", "/login"]]),
          ].map(([label, path]) => (
            <button key={path} onClick={() => go(path)} className="block w-full text-left py-3 px-3 -mx-3 rounded-xl text-ink/80 hover:bg-purple-50">
              {label}
            </button>
          ))}
          <button onClick={handleBookClick} className="btn-primary w-full mt-2">Book Now</button>
          {user && (
            <button onClick={handleLogout} className="flex w-full items-center justify-center gap-2 mt-2 py-2.5 rounded-full border border-pink-200 text-pink-700 font-medium">
              Logout
            </button>
          )}
        </div>
      )}
    </header>
  );
}
