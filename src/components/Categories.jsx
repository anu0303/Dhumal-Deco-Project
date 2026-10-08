import { useNavigate } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { activeEvents, formatRupees, startingPrice } from "../data/events";
import { designImage } from "../data/designImages";

// Rows of 3 columns: wide (2) + normal (1), then normal + wide, and so on. A single card left at the end fills the row.
const wideSpan = (i, n) => {
  if (n % 2 === 1 && i === n - 1) return "sm:col-span-2 lg:col-span-3";
  const row = Math.floor(i / 2);
  return (row % 2 === 0 ? i % 2 === 0 : i % 2 === 1) ? "lg:col-span-2" : "";
};

// ✅ Event cards (Birthday, Wedding, …) — used on the home page and the packages page
export default function Categories({ showHeading = true }) {
  const navigate = useNavigate();

  return (
    <section>
      {showHeading && (
        <div className="text-center mb-12">
          <p className="eyebrow">What we decorate</p>
          <h2 className="text-4xl md:text-5xl text-purple-900 mt-3">Choose your celebration</h2>
          <p className="text-ink/60 mt-3 max-w-xl mx-auto">
            Every event has its own packages and design photos. Pick one you love and book it in minutes.
          </p>
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {activeEvents().map((e, i, all) => (
          <button
            key={e.slug}
            onClick={() => navigate(`/package/${e.slug}`)}
            className={`group relative overflow-hidden rounded-3xl text-left shadow-soft ${
              // wide cards chosen so the event cards always fill full rows of 3 columns
              `h-80 ${wideSpan(i, all.length)}`
            }`}
          >
            <img
              src={designImage(e.cover)}
              alt={e.name}
              className="absolute inset-0 w-full h-full object-cover transition duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-purple-900/90 via-purple-900/30 to-transparent" />
            <div className="absolute bottom-0 p-6 text-white w-full flex items-end justify-between gap-4">
              <div>
                <h3 className="font-display text-3xl">{e.name}</h3>
                <p className="text-white/80 text-sm mt-1">{e.tagline}</p>
                <p className="text-gold-300 text-sm mt-2">
                  {e.packages.length} package{e.packages.length > 1 ? "s" : ""} · from {formatRupees(startingPrice(e))}
                </p>
              </div>
              <span className="shrink-0 w-11 h-11 rounded-full bg-white/15 backdrop-blur flex items-center justify-center transition group-hover:bg-gold-500">
                <ArrowUpRight size={20} />
              </span>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
