import { useNavigate } from "react-router-dom";
import { isLoggedIn } from "../api";
import { EVENTS, formatRupees } from "../data/events";
import { designImage, shownDesigns } from "../data/designImages";

// ✅ "Popular designs" strip on the home page: the first design of a few packages
const FEATURED = [
  ["marriage", "Hindu Wedding (Mandap)"],
  ["birthday", "1st Birthday"],
  ["marriage", "Ring Ceremony"],
  ["baby-shower", "Theme Baby Shower"],
  ["anniversary", "1st Anniversary"],
  ["marriage", "Haldi Ceremony"],
];

export default function Packages() {
  const navigate = useNavigate();

  const items = FEATURED.map(([slug, pkgName]) => {
    const event = EVENTS.find((e) => e.slug === slug);
    const pkg = event?.packages.find((p) => p.name === pkgName);
    const design = shownDesigns(pkg)[0];
    return event && pkg && design ? { event, pkg, design } : null;
  }).filter(Boolean);

  const book = (item) => {
    const state = { eventType: item.event.slug, packageName: item.pkg.name, design: item.design.file };
    if (!isLoggedIn()) navigate("/login", { state: { from: "/book", ...state } });
    else navigate("/book", { state });
  };

  return (
    <section>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
        <div>
          <p className="eyebrow">Most loved</p>
          <h2 className="text-4xl md:text-5xl text-purple-900 mt-3">Popular designs</h2>
        </div>
        <button onClick={() => navigate("/packages")} className="btn-outline self-start md:self-auto">
          See all packages
        </button>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
        {items.map((item) => (
          <article key={item.design.file} className="group">
            <button
              onClick={() => book(item)}
              aria-label={`Book ${item.design.title}`}
              className="block w-full relative overflow-hidden rounded-3xl h-72 shadow-soft text-left"
            >
              <img
                src={designImage(item.design.file)}
                alt={item.design.title}
                className="w-full h-full object-cover transition duration-700 group-hover:scale-105"
              />
              <span className="absolute top-4 left-4 bg-white/90 text-purple-800 text-xs font-medium px-3 py-1 rounded-full">
                {item.event.name}
              </span>
              <span className="absolute bottom-4 right-4 bg-purple-800/90 text-white text-xs font-medium px-3 py-1.5 rounded-full opacity-0 group-hover:opacity-100 transition">
                Book this design →
              </span>
            </button>
            <div className="mt-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-xl text-purple-900">{item.design.title}</h3>
                <p className="text-sm text-ink/60">{item.pkg.name}</p>
              </div>
              <p className="font-semibold text-pink-700 whitespace-nowrap">{formatRupees(item.pkg.price)}</p>
            </div>
            <button onClick={() => book(item)} className="mt-3 text-sm font-medium text-purple-700 hover:underline">
              Book this design →
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
