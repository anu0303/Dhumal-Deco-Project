import { useParams, useNavigate } from "react-router-dom";
import { isLoggedIn } from "../api";
import { useState } from "react";
import Sidebar from "../components/Sidebar";
import { ImageOff, X } from "lucide-react";
import { findEvent, formatRupees, startingPrice, fullPackageNames } from "../data/events";
import { designImage, shownDesigns, useUploadedDesigns } from "../data/designImages";

// ✅ One event (e.g. Birthday): every package type with its theme designs and price.
// Customers pick a design to book it, or ask for their own custom theme.
export default function PackageDetails() {
  const { type } = useParams();
  const navigate = useNavigate();
  const [preview, setPreview] = useState(null); // { pkg, design }

  const event = findEvent(type);
  const uploaded = useUploadedDesigns(event?.name); // decorator's own work added from the admin panel
  const designsOf = (pkg) => [...uploaded.filter((u) => u.packageName === pkg.name), ...shownDesigns(pkg)];

  // Go to booking (login first if needed) with the chosen package / design
  const book = (state) => {
    const full = { eventType: event.slug, ...state };
    if (!isLoggedIn()) navigate("/login", { state: { from: "/book", ...full } });
    else navigate("/book", { state: full });
  };

  // Wedding: price of all functions together (engagement + haldi + mehendi + wedding + reception)
  const fullPrice = event?.multi
    ? fullPackageNames(event).reduce((sum, n) => sum + event.packages.find((p) => p.name === n).price, 0)
    : 0;

  if (!event) {
    return (
      <div className="min-h-screen bg-ivory flex">
        <Sidebar />
        <div className="flex-1 min-w-0 px-4 sm:px-8 pt-20 pb-10 lg:p-10 text-gray-500">Event not found.</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ivory flex">
      <Sidebar active="packages" />

      <div className="flex-1 min-w-0 pt-14 lg:pt-0">
        {/* EVENT BANNER */}
        <div className="relative min-h-[18rem] overflow-hidden flex">
          <img src={designImage(event.cover)} alt="" className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-purple-900/90 via-purple-900/70 to-purple-900/40 md:via-purple-900/50 md:to-transparent" />
          <div className="relative w-full flex flex-col justify-end p-6 pt-16 md:p-10 text-white">
            <p className="eyebrow !text-gold-300">
              {event.multi ? `${event.packages.length} functions · book one or all` : `${event.packages.length} packages`} · from{" "}
              {formatRupees(startingPrice(event))}
            </p>
            <h1 className="text-4xl md:text-5xl mt-2">{event.name} Decoration</h1>
            <p className="text-white/80 mt-2 max-w-xl">{event.tagline}. Pick a design you love — or ask for your own theme.</p>
          </div>
        </div>

        <div className="p-4 sm:p-6 md:p-10 max-w-7xl">

        {/* WEDDING: book one function or the whole wedding */}
        {event.multi && (
          <section className="mb-10 bg-white rounded-3xl shadow-soft p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 border border-gold-300">
            <div>
              <h2 className="text-2xl text-purple-900">Book one function — or the full wedding</h2>
              <p className="text-sm text-ink/60 mt-1 max-w-2xl">
                Only need Haldi? Book just that. Want everything? The full package covers{" "}
                {fullPackageNames(event)
                  .map((n) => event.packages.find((p) => p.name === n).short)
                  .join(", ")
                  .replace(/, ([^,]*)$/, " and $1")}
                , each on its own date with the design you choose.
              </p>
            </div>
            <div className="text-center shrink-0">
              <p className="font-display text-2xl text-pink-700">{formatRupees(fullPrice)}</p>
              <button onClick={() => book({ fullPackage: true })} className="btn-primary mt-2 whitespace-nowrap">
                Book full wedding package
              </button>
            </div>
          </section>
        )}

        {event.packages.map((pkg) => (
          <section key={pkg.name} className="mb-10">
            <div className="flex items-end justify-between mb-4 gap-4 border-b border-purple-100 pb-3">
              <div>
                <h2 className="text-2xl text-purple-900">{pkg.name}</h2>
                <p className="text-sm text-ink/60 mt-1">{pkg.desc}</p>
              </div>
              <p className="font-display text-2xl text-pink-700 whitespace-nowrap">{formatRupees(pkg.price)}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {designsOf(pkg).map((d) => (
                <div key={d.file} className="bg-white rounded-3xl shadow-soft overflow-hidden group">
                  <div className="h-60 bg-purple-50 overflow-hidden cursor-pointer" onClick={() => setPreview({ pkg, design: d })}>
                    <img
                      src={designImage(d.file)}
                      alt={d.title}
                      className="w-full h-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-gray-800">{d.title}</p>
                      <p className="text-sm text-purple-600">{formatRupees(pkg.price)}</p>
                    </div>
                    <button
                      onClick={() => book({ packageName: pkg.name, design: d.file })}
                      className="bg-purple-700 hover:bg-purple-800 text-white text-sm px-4 py-2 rounded-full whitespace-nowrap"
                    >
                      Book this design
                    </button>
                  </div>
                </div>
              ))}

              {designsOf(pkg).length === 0 && (
                <div className="bg-white rounded-xl shadow p-6 flex flex-col items-center justify-center text-center text-gray-500 min-h-[14rem]">
                  <ImageOff className="text-gray-300 mb-2" size={36} />
                  <p className="text-sm">Design photos coming soon</p>
                  <button
                    onClick={() => book({ packageName: pkg.name })}
                    className="mt-4 bg-purple-600 hover:bg-purple-700 text-white text-sm px-4 py-2 rounded-lg"
                  >
                    Book this package
                  </button>
                </div>
              )}
            </div>
          </section>
        ))}

        {/* CUSTOM THEME */}

        <section className="bg-purple-900 rounded-[2rem] p-10 text-white flex flex-col md:flex-row items-center justify-between gap-6 shadow-soft">
          <div>
            <h2 className="text-3xl">
              Have your own theme in mind?
            </h2>
            <p className="text-white/90 mt-1">
              Describe your idea and upload reference photos. Dhumal Decorator will send you a price quote right here on the website.
            </p>
          </div>
          <button
            onClick={() => book({ custom: true })}
            className="btn-primary !bg-gold-500 !text-purple-900 hover:!bg-gold-300 whitespace-nowrap"
          >
            Request a custom theme
          </button>
        </section>

        </div>

        {/* FULL SCREEN PREVIEW */}
        {preview && (
          <div onClick={() => setPreview(null)} className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-6">
            <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl overflow-hidden max-w-3xl w-full">
              <div className="relative bg-gray-900">
                <img src={designImage(preview.design.file)} alt={preview.design.title} className="max-h-[65vh] w-full object-contain" />
                <button onClick={() => setPreview(null)} className="absolute top-3 right-3 bg-white/90 rounded-full p-1.5">
                  <X size={18} />
                </button>
              </div>
              <div className="p-5 flex items-center justify-between gap-4">
                <div>
                  <p className="font-semibold text-gray-800">{preview.design.title}</p>
                  <p className="text-sm text-gray-500">
                    {preview.pkg.name} · <span className="text-purple-600 font-medium">{formatRupees(preview.pkg.price)}</span>
                  </p>
                </div>
                <button
                  onClick={() => book({ packageName: preview.pkg.name, design: preview.design.file })}
                  className="bg-purple-600 hover:bg-purple-700 text-white px-5 py-2.5 rounded-lg"
                >
                  Book this design
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
