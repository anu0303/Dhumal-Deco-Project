import { isLoggedIn } from "../api";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";
import Footer from "./Footer";

// ✅ Same frame on every page:
//   • logged-in customer → the left sidebar menu (like My Bookings, Book Event, …)
//   • visitor / admin browsing the site → the top menu
// topMenu = always use the top menu (the home page keeps its original top navbar)
export default function SiteLayout({ active, children, topMenu = false }) {
  if (!topMenu && isLoggedIn("customer")) {
    return (
      <div className="min-h-screen bg-ivory flex">
        <Sidebar active={active} />
        <div className="flex-1 min-w-0 pt-14 lg:pt-0 flex flex-col">
          <div className="flex-1">{children}</div>
          <Footer />
        </div>
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-ivory">
      <Navbar />
      {children}
      <Footer />
    </div>
  );
}
