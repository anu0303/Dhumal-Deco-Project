import { Link } from "react-router-dom";
import { MapPin, Mail, Phone, MessageCircle } from "lucide-react";
import { activeEvents } from "../data/events";
import { BUSINESS, prettyPhone, whatsappLink } from "../data/site";

export default function Footer() {
  return (
    <footer className="bg-purple-900 text-purple-100 mt-24">
      <div className="max-w-7xl mx-auto px-6 py-14 grid gap-10 md:grid-cols-4">
        <div className="md:col-span-2">
          <p className="font-display text-2xl text-white">
            Dhumal<span className="text-gold-300">Deco</span>
          </p>
          <p className="text-purple-200/80 mt-3 max-w-sm text-sm leading-relaxed">
            Hand-crafted decoration for Hindu weddings, birthdays, anniversaries, baby showers and every family celebration —
            by {BUSINESS.legalName}.
          </p>
          <p className="flex items-center gap-2 text-sm mt-4 text-purple-200/80">
            <MapPin size={16} className="text-gold-300" /> {BUSINESS.address}
          </p>
          <p className="flex flex-wrap gap-x-5 gap-y-2 text-sm mt-3 text-purple-200/80">
            <a href={`tel:+91${BUSINESS.phone}`} className="flex items-center gap-2 hover:text-white">
              <Phone size={16} className="text-gold-300" /> {prettyPhone(BUSINESS.phone)}
            </a>
            <a href={whatsappLink()} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:text-white">
              <MessageCircle size={16} className="text-gold-300" /> WhatsApp
            </a>
          </p>
        </div>

        <div>
          <p className="eyebrow !text-gold-300 mb-4">Events</p>
          <ul className="space-y-2 text-sm">
            {activeEvents().map((e) => (
              <li key={e.slug}>
                <Link to={`/package/${e.slug}`} className="hover:text-white">
                  {e.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="eyebrow !text-gold-300 mb-4">Quick links</p>
          <ul className="space-y-2 text-sm">
            <li><Link to="/packages" className="hover:text-white">All packages</Link></li>
            <li><Link to="/book" className="hover:text-white">Book an event</Link></li>
            <li><Link to="/payments" className="hover:text-white">My bookings</Link></li>
            <li><Link to="/my-payments" className="hover:text-white">Payments</Link></li>
            <li>
              <Link to="/contact" className="hover:text-white flex items-center gap-2">
                <Mail size={14} /> Send us a message
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-6 py-5 flex flex-col sm:flex-row gap-3 justify-between text-xs text-purple-200/60">
          <p>© {new Date().getFullYear()} {BUSINESS.legalName}. All rights reserved.</p>
          <p className="flex flex-wrap gap-4">
            <Link to="/policy/terms" className="hover:text-white">Terms & Conditions</Link>
            <Link to="/policy/refund" className="hover:text-white">Cancellation & Refund</Link>
            <Link to="/policy/privacy" className="hover:text-white">Privacy Policy</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
