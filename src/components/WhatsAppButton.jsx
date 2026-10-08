import { useLocation } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { whatsappLink } from "../data/site";

// ✅ Floating "Chat on WhatsApp" button on the customer pages (not on login, checkout or the admin panel)
// (the Contact page already has its own WhatsApp button)
const HIDDEN = ["/admin", "/login", "/signup", "/verify-email", "/forgot-password", "/checkout", "/payment-success", "/contact"];

export default function WhatsAppButton() {
  const { pathname } = useLocation();
  if (HIDDEN.some((p) => pathname.startsWith(p))) return null;

  return (
    <a
      href={whatsappLink()}
      target="_blank"
      rel="noreferrer"
      aria-label="Chat with Dhumal Decorator on WhatsApp"
      title="Chat on WhatsApp"
      className="group fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center bg-[#1f9d55] hover:bg-[#188a49] text-white rounded-full shadow-lg transition"
    >
      <MessageCircle size={24} />
      <span className="pointer-events-none absolute right-16 whitespace-nowrap bg-ink text-white text-xs rounded-full px-3 py-1.5 opacity-0 group-hover:opacity-100 transition">
        Chat on WhatsApp
      </span>
    </a>
  );
}
