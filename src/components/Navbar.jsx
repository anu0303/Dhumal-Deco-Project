import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { useState, useRef, useEffect } from "react";

export default function Navbar() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user"));

  const [profileOpen, setProfileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const dropdownRef = useRef();

  useEffect(() => {
    function handleClickOutside(event) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target)
      ) {
        setProfileOpen(false);
        setMenuOpen(false);
      }
    }

    document.addEventListener("click", handleClickOutside);

    return () => {
      document.removeEventListener("click", handleClickOutside);
    };
  }, []);

  return (
    <div className="flex justify-between items-center px-8 py-4 bg-white/70 backdrop-blur-md shadow-sm border-b border-gray-200 sticky top-0 z-50">

      {/* LOGO */}
     <div
  onClick={() => navigate("/")}
  className="flex items-center gap-3 cursor-pointer group"
>
  <div className="relative">
    <img
      src="/logo.png"
      alt="DhumalDeco"
      className="w-14 h-14 object-contain rounded-lg transition-all duration-300 group-hover:scale-110"
    />

    {/* glow effect */}
    <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition duration-300 blur-md bg-purple-300/30"></div>
  </div>

  <div className="leading-tight">
    <h1 className="text-xl font-bold text-gray-800 tracking-tight">
      Dhumal<span className="text-purple-600">Deco</span>
    </h1>
    <p className="text-xs text-gray-500">
      Event Planning
    </p>
  </div>
</div>

      {/* DESKTOP MENU */}
      <div className="hidden md:flex items-center gap-6 text-sm">

        <button onClick={() => navigate("/packages")}>
          Packages
        </button>

        <button onClick={() => navigate("/contact")}>
          Contact
        </button>

        <button
          onClick={() => navigate("/book")}
          className="bg-gradient-to-r from-purple-500 to-pink-500 text-white px-4 py-1.5 rounded-lg shadow-md hover:scale-105 transition"
        >
          Book Now
        </button>

        {/* PROFILE */}
        {user && (
          <div className="relative" ref={dropdownRef}>

            {/* PROFILE BUTTON */}
            <div
              onClick={(e) => {
                e.stopPropagation();
                setProfileOpen((prev) => !prev);
              }}
              className="flex items-center gap-2 cursor-pointer"
            >
              <div className="w-8 h-8 bg-purple-500 text-white flex items-center justify-center rounded-full">
                {user?.name?.charAt(0)}
              </div>

              <span className="font-medium">
                {user?.name}
              </span>
            </div>

            {/* DROPDOWN */}
            {profileOpen && (
              <div
                className="absolute right-0 mt-2 w-44 bg-white border rounded-lg shadow z-50"
                onClick={(e) => e.stopPropagation()}
              >

                <div
                  onClick={() => {
                    setProfileOpen(false);
                    navigate("/profile");
                  }}
                  className="px-4 py-2 hover:bg-gray-100 cursor-pointer"
                >
                  My Profile
                </div>

                <div
                  onClick={() => {
                    setProfileOpen(false);
                    navigate("/payments");
                  }}
                  className="px-4 py-2 hover:bg-gray-100 cursor-pointer"
                >
                  Payments
                </div>

                <div
                  onClick={() => {
                    setProfileOpen(false);
                    navigate("/notifications");
                  }}
                  className="px-4 py-2 hover:bg-gray-100 cursor-pointer"
                >
                  Notifications
                </div>

                <div
                  onClick={() => {
                    localStorage.removeItem("user");
                    toast.success("Logged out successfully 👋");
                    navigate("/login");
                  }}
                  className="px-4 py-2 text-red-500 hover:bg-gray-100 cursor-pointer"
                >
                  Logout
                </div>

              </div>
            )}
          </div>
        )}
      </div>

      {/* MOBILE MENU */}
      <div className="md:hidden" ref={dropdownRef}>
        <button onClick={() => setMenuOpen((prev) => !prev)}>
          ☰
        </button>

        {menuOpen && (
          <div className="absolute right-4 top-16 bg-white border rounded-lg shadow p-4 w-44">

            <div
              onClick={() => {
                setMenuOpen(false);
                navigate("/packages");
              }}
              className="py-2 cursor-pointer"
            >
              Packages
            </div>

            <div
              onClick={() => {
                setMenuOpen(false);
                navigate("/contact");
              }}
              className="py-2 cursor-pointer"
            >
              Contact
            </div>

            <div
              onClick={() => {
                setMenuOpen(false);
                navigate("/book");
              }}
              className="py-2 cursor-pointer"
            >
              Book Now
            </div>

            {user && (
              <>
                <div
                  onClick={() => {
                    setMenuOpen(false);
                    navigate("/profile");
                  }}
                  className="py-2 cursor-pointer"
                >
                  Profile
                </div>

                <div
                  onClick={() => {
                    localStorage.removeItem("user");
                    toast.success("Logged out successfully 👋");
                    navigate("/login");
                  }}
                  className="py-2 text-red-500 cursor-pointer"
                >
                  Logout
                </div>
              </>
            )}

          </div>
        )}
      </div>

    </div>
  );
}