import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";
import { designImage } from "../data/designImages";
import { HERO_SLIDES } from "../data/site";
import { findEvent } from "../data/events";

// ✅ Home-page slider: one slide per event. Arrows, dots, swipe on phones, pauses when the mouse is over it.
// Clicking a slide opens that event's designs, where the customer picks one and books it.
export default function Carousel({ onBook }) {
  const navigate = useNavigate();
  // Only slides whose event is still offered (e.g. an event the admin hid is skipped)
  const slides = HERO_SLIDES.filter((s) => !s.slug || findEvent(s.slug)?.packages.length);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef(null);

  const go = (i) => setIndex((i + slides.length) % slides.length);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % slides.length), 6000);
    return () => clearInterval(t);
  }, [paused, slides.length]);

  const open = (s) => navigate(s.slug ? `/package/${s.slug}` : "/packages");

  return (
    <section
      className="relative h-[78vh] min-h-[560px] overflow-hidden select-none"
      aria-roledescription="carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        touchX.current = null;
      }}
    >
      {slides.map((s, i) => {
        const event = s.slug ? findEvent(s.slug) : null;
        const active = i === index;
        return (
          <div
            key={s.file}
            aria-hidden={!active}
            onClick={() => open(s)}
            className={`absolute inset-0 cursor-pointer transition-opacity duration-1000 ${active ? "opacity-100 z-10" : "opacity-0 z-0 pointer-events-none"}`}
          >
            <img
              src={designImage(s.file)}
              alt={event ? `${event.name} decoration` : "Decoration by Dhumal Decorator"}
              className={`absolute inset-0 w-full h-full object-cover transition-transform duration-[6000ms] ${active ? "scale-105" : "scale-100"}`}
            />
            {/* Darken for readable text */}
            <div className="absolute inset-0 bg-gradient-to-r from-purple-900/85 via-purple-900/55 to-transparent" />

            <div className="relative h-full max-w-7xl mx-auto px-6 sm:px-20 flex items-center">
              <div className={`max-w-2xl text-white transition-all duration-700 ${active ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"}`}>
                <p className="eyebrow !text-gold-300">{s.eyebrow}</p>
                <h1 className="text-4xl sm:text-5xl md:text-7xl leading-[1.05] mt-4">
                  {s.title} <em className="text-gold-300 italic">{s.accent}</em>
                </h1>
                <p className="text-white/85 text-base sm:text-lg mt-6 max-w-xl">{s.text}</p>
                <div className="flex flex-wrap gap-3 sm:gap-4 mt-8 sm:mt-10">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      open(s);
                    }}
                    className="btn-primary !bg-gold-500 !text-purple-900 hover:!bg-gold-300"
                  >
                    {event ? `See ${event.name.toLowerCase()} designs` : "Explore packages"} <ArrowRight size={18} />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onBook?.(event);
                    }}
                    className="btn-outline !border-white !text-white hover:!bg-white/10"
                  >
                    Book now
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {/* ARROWS */}
      <button
        onClick={() => go(index - 1)}
        aria-label="Previous slide"
        className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 backdrop-blur text-white items-center justify-center"
      >
        <ChevronLeft size={22} />
      </button>
      <button
        onClick={() => go(index + 1)}
        aria-label="Next slide"
        className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 backdrop-blur text-white items-center justify-center"
      >
        <ChevronRight size={22} />
      </button>

      {/* DOTS */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex gap-2">
        {slides.map((s, i) => (
          <button
            key={s.file}
            onClick={() => go(i)}
            aria-label={`Show slide ${i + 1}`}
            className={`h-1.5 rounded-full transition-all ${i === index ? "w-8 bg-gold-300" : "w-3 bg-white/50 hover:bg-white/80"}`}
          />
        ))}
      </div>
    </section>
  );
}
