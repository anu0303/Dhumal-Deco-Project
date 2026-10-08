import { useState } from "react";
import { toast } from "../utils/toast";
import { MapPin, Mail, Clock, Send, CheckCircle2, Phone, MessageCircle } from "lucide-react";
import SiteLayout from "../components/SiteLayout";
import { designImage } from "../data/designImages";
import { BUSINESS, prettyPhone, whatsappLink } from "../data/site";
import { API, isLoggedIn } from "../api";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;
const MIN_MESSAGE = 10;

// ✅ Contact page — the message is emailed to Dhumal Decorator, and he replies straight to the customer's email
export default function Contact() {
  // Logged in → name and email come from the account (can't be mistyped). Visitor → types the email twice.
  const loggedIn = isLoggedIn("customer");
  const user = loggedIn ? JSON.parse(localStorage.getItem("user")) : null;
  const empty = { name: user?.name || "", email: user?.email || "", confirmEmail: "", phone: user?.phone || "", message: "" };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [sentTo, setSentTo] = useState("");

  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  const validate = () => {
    const e = {};
    if (form.name.trim().length < 2) e.name = "Please enter your name";
    if (!EMAIL_RE.test(form.email.trim())) e.email = "Please enter a valid email — we reply to it";
    else if (!loggedIn && form.confirmEmail.trim().toLowerCase() !== form.email.trim().toLowerCase())
      e.confirmEmail = "The two emails don't match — please check for a typo";
    if (form.phone && !/^[6-9]\d{9}$/.test(form.phone)) e.phone = "Enter a 10-digit mobile number, or leave it empty";
    if (form.message.trim().length < MIN_MESSAGE) e.message = `Please write a little more (at least ${MIN_MESSAGE} characters)`;
    setErrors(e);
    return !Object.keys(e).length;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSending(true);
    try {
      const token = loggedIn ? localStorage.getItem("token") : null;
      const res = await fetch(`${API}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message);
      setSentTo(data.email || form.email);
      setSent(true);
      setForm({ ...empty, message: "" });
    } catch (err) {
      toast.error("Message not sent", err.message || "Please check your connection and try again");
    } finally {
      setSending(false);
    }
  };

  const input = (k) =>
    `w-full border bg-ivory/60 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-purple-200 ${
      errors[k] ? "border-pink-400" : "border-purple-100"
    }`;
  const Err = ({ k }) => (errors[k] ? <p className="text-xs text-pink-700 mt-1">{errors[k]}</p> : null);

  return (
    <SiteLayout active="contact">
      {/* BANNER */}
      <div className="relative h-56 md:h-64 overflow-hidden">
        <img src={designImage("wed-haldi-1.jpg")} alt="" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-purple-900/75" />
        <div className="relative max-w-6xl mx-auto px-6 h-full flex flex-col justify-center text-white">
          <p className="eyebrow !text-gold-300">Get in touch</p>
          <h1 className="text-4xl md:text-5xl mt-2">Contact us</h1>
          <p className="text-white/80 mt-2 max-w-xl">Questions, special requests or feedback — write to us and we'll reply by email.</p>
        </div>
      </div>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 grid md:grid-cols-5 gap-6 md:gap-8 items-start">
        {/* DETAILS */}
        <aside className="md:col-span-2 bg-white rounded-3xl p-6 sm:p-8 shadow-soft space-y-5 order-2 md:order-1">
          <h2 className="text-2xl text-purple-900">{BUSINESS.legalName}</h2>
          <p className="flex gap-3 text-ink/80">
            <MapPin className="text-gold-700 shrink-0" size={20} /> {BUSINESS.address}
          </p>
          <p className="flex gap-3 text-ink/80">
            <Mail className="text-gold-700 shrink-0" size={20} /> We reply by email to the address you enter.
          </p>
          <p className="flex gap-3 text-ink/80">
            <Clock className="text-gold-700 shrink-0" size={20} /> Usually within one working day · {BUSINESS.hours}
          </p>
          <a href={`tel:+91${BUSINESS.phone}`} className="flex gap-3 text-ink/80 hover:text-purple-800">
            <Phone className="text-gold-700 shrink-0" size={20} /> Call {prettyPhone(BUSINESS.phone)}
          </a>
          <a
            href={whatsappLink()}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-center gap-2 bg-[#1f9d55] hover:bg-[#188a49] text-white rounded-full py-2.5 text-sm font-medium"
          >
            <MessageCircle size={18} /> Chat on WhatsApp
          </a>
          <div className="text-sm text-ink/60 border-t border-purple-100 pt-5">
            <p>
              Want your own décor idea? Use <b>“Request a custom theme”</b> on any event page to get a price quote.
            </p>
          </div>
        </aside>

        {/* FORM */}
        <div className="md:col-span-3 bg-white rounded-3xl p-6 sm:p-8 shadow-soft order-1 md:order-2">
          {sent ? (
            <div className="text-center py-10">
              <CheckCircle2 size={48} className="mx-auto text-green-600" />
              <h2 className="text-2xl text-purple-900 mt-4">Message sent</h2>
              <p className="text-ink/60 mt-2">
                Thank you! Dhumal Decorator will reply to <b>{sentTo}</b> soon. A copy of your message is in that inbox.
              </p>
              <button onClick={() => setSent(false)} className="btn-outline mt-6">
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="space-y-4">
              <h2 className="text-2xl text-purple-900">Send a message</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <label className="block text-sm text-ink/70">
                  Your name
                  <input
                    value={form.name}
                    readOnly={loggedIn}
                    onChange={(e) => set("name", e.target.value)}
                    className={`${input("name")} mt-1 ${loggedIn ? "!bg-gray-50 text-ink/60 cursor-not-allowed" : ""}`}
                    maxLength={100}
                  />
                  <Err k="name" />
                </label>
                <label className="block text-sm text-ink/70">
                  Mobile <span className="text-ink/40">(optional)</span>
                  <input
                    value={form.phone}
                    inputMode="numeric"
                    onChange={(e) => set("phone", e.target.value.replace(/\D/g, "").slice(0, 10))}
                    className={`${input("phone")} mt-1`}
                  />
                  <Err k="phone" />
                </label>
              </div>
              {loggedIn ? (
                <label className="block text-sm text-ink/70">
                  Your email
                  <input type="email" value={form.email} readOnly className={`${input("email")} mt-1 !bg-gray-50 text-ink/60 cursor-not-allowed`} />
                  <span className="text-xs text-ink/40">We reply to your account email. Not you? Log out first.</span>
                </label>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  <label className="block text-sm text-ink/70">
                    Your email
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => set("email", e.target.value.trim())}
                      className={`${input("email")} mt-1`}
                      maxLength={255}
                      autoComplete="email"
                    />
                    <Err k="email" />
                  </label>
                  <label className="block text-sm text-ink/70">
                    Type your email again
                    <input
                      type="email"
                      value={form.confirmEmail}
                      onChange={(e) => set("confirmEmail", e.target.value.trim())}
                      onPaste={(e) => e.preventDefault()}
                      className={`${input("confirmEmail")} mt-1`}
                      maxLength={255}
                      autoComplete="off"
                    />
                    <Err k="confirmEmail" />
                  </label>
                </div>
              )}
              <label className="block text-sm text-ink/70">
                Message
                <textarea
                  value={form.message}
                  onChange={(e) => set("message", e.target.value)}
                  placeholder="How can we help? Include your booking number if it's about a booking."
                  rows={5}
                  maxLength={1000}
                  className={`${input("message")} mt-1`}
                />
                <span className="flex justify-between">
                  <Err k="message" />
                  <span className="text-xs text-ink/40 ml-auto mt-1">{form.message.length}/1000</span>
                </span>
              </label>
              <button type="submit" disabled={sending} className="btn-primary w-full justify-center disabled:opacity-60">
                <Send size={16} /> {sending ? "Sending..." : "Send message"}
              </button>
            </form>
          )}
        </div>
      </main>

      {/* FAQ — answers to the questions customers ask most */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 pb-16">
        <p className="eyebrow text-center">Good to know</p>
        <h2 className="text-3xl md:text-4xl text-purple-900 text-center mt-2 mb-8">Frequently asked questions</h2>
        <div className="space-y-3">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group bg-white rounded-2xl shadow-soft px-5 py-4 open:pb-5">
              <summary className="flex items-center justify-between gap-4 cursor-pointer list-none font-medium text-ink">
                {q}
                <span className="text-purple-700 text-xl leading-none transition group-open:rotate-45">+</span>
              </summary>
              <p className="text-ink/70 text-[15px] leading-relaxed mt-3">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </SiteLayout>
  );
}

// ⚠️ Test answers — Satish should read these before the site goes live
const FAQ = [
  [
    "Which places do you decorate in?",
    "We're based in Dhargal, Pernem and decorate at homes, halls and venues across Goa. For a venue outside Goa, send us a message first.",
  ],
  [
    "How do I book a decoration?",
    "Choose your event, pick a design you like and press “Book this design”. Add the date, venue and number of guests — you'll get a confirmation email straight away.",
  ],
  [
    "How do I pay?",
    "By UPI or in cash. For UPI, bookings up to ₹1,00,000 can be paid in full or with a 50% advance; bigger bookings pay 50% advance and the rest after the event. Cash is paid to Dhumal Decorator directly.",
  ],
  [
    "Can I change or cancel my booking?",
    "Yes — for 2 days after booking you can edit the date, venue or guests, or cancel it yourself from My Bookings. After that, message us. You can switch between UPI and cash any time until it's paid. Refunds follow our Cancellation & Refund Policy.",
  ],
  [
    "I have my own theme idea. Can you do it?",
    "Yes! Choose “My own theme” when booking, describe your idea and add reference photos. Dhumal Decorator sends you a price quote — you can accept it, ask for changes, or decline.",
  ],
  [
    "Can I book for someone else, like my parents' anniversary?",
    "Yes. On the booking form choose “For someone else” and enter their name and mobile number. Confirmations still come to your email.",
  ],
  [
    "What if my date is crossed out in the calendar?",
    "That date is already fully booked. Please choose another date, or send us a message and we'll see what we can do.",
  ],
];
