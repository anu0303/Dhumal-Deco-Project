import { useNavigate } from "react-router-dom";
import { isLoggedIn } from "../api";
import SiteLayout from "../components/SiteLayout";
import Carousel from "../components/Carousel";
import Categories from "../components/Categories";
import Packages from "../components/Packages";
import { designImage } from "../data/designImages";
import { activeEvents } from "../data/events";

const STEPS = [
  { title: "Pick a design", text: "Browse packages for your event and choose a décor design you love." },
  { title: "Book online", text: "Add date, venue and guests — for yourself or someone else. Edit or cancel within 2 days." },
  { title: "Pay your way", text: "Pay by UPI or in cash — and switch any time until it's paid." },
  { title: "We decorate", text: "Our team sets everything up on the day. Updates arrive on your email." },
];

export default function Home() {
  const navigate = useNavigate();

  // "Book now" on a slide: that event is already chosen on the booking form
  const handleBookClick = (event) => {
    const state = event ? { eventType: event.slug } : undefined;
    if (!isLoggedIn()) navigate("/login", { state: { from: "/book", ...(state || {}) } });
    else navigate("/book", { state });
  };

  const requestCustom = () => {
    const state = { eventType: "birthday", custom: true };
    if (!isLoggedIn()) navigate("/login", { state: { from: "/book", ...state } });
    else navigate("/book", { state });
  };

  return (
    <SiteLayout active="home" topMenu>
      {/* HERO SLIDER — click a slide to see that event's designs */}
      <Carousel onBook={handleBookClick} />

      {/* TRUST STRIP */}
      <div className="bg-purple-800 text-purple-100">
        <div className="max-w-7xl mx-auto px-6 py-5 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm text-center">
          <p>{activeEvents().length} event types</p>
          <p>Design photos for every package</p>
          <p>UPI or cash payment</p>
          <p>Custom themes on request</p>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-6">
        {/* EVENTS */}
        <div className="mt-24">
          <Categories />
        </div>

        {/* HOW IT WORKS */}
        <section className="mt-28">
          <div className="text-center mb-12">
            <p className="eyebrow">How it works</p>
            <h2 className="text-4xl md:text-5xl text-purple-900 mt-3">Booking in four easy steps</h2>
          </div>
          <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-10 border-t border-purple-100 pt-10">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <p className="font-display text-4xl text-gold-700">{String(i + 1).padStart(2, "0")}</p>
                <h3 className="font-display text-xl text-purple-900 mt-3">{s.title}</h3>
                <p className="text-sm text-ink/60 mt-2 leading-relaxed">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* POPULAR DESIGNS */}
        <div className="mt-28">
          <Packages />
        </div>

        {/* CUSTOM THEME */}
        <section className="mt-28 grid md:grid-cols-2 rounded-[2rem] overflow-hidden bg-purple-900 text-white shadow-soft">
          <button onClick={requestCustom} className="block h-72 md:h-full overflow-hidden group" aria-label="Request a custom theme">
            <img src={designImage("wed-mehendi-1.jpg")} alt="" className="w-full h-full object-cover transition duration-700 group-hover:scale-105" />
          </button>
          <div className="p-10 md:p-14 flex flex-col justify-center">
            <p className="eyebrow !text-gold-300">Custom themes</p>
            <h2 className="text-4xl mt-3">Have a theme in mind that's all yours?</h2>
            <p className="text-purple-100/85 mt-4 leading-relaxed">
              Describe your idea, share colours and reference photos. Dhumal Decorator sends you a price quote right here on the
              website — accept it and pay online, no calls needed.
            </p>
            <button onClick={requestCustom} className="btn-primary !bg-gold-500 !text-purple-900 hover:!bg-gold-300 mt-8 self-start">
              Request a custom theme
            </button>
          </div>
        </section>
      </main>
    </SiteLayout>
  );
}
