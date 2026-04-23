import { useState, useEffect } from "react";

import wedding from "../assets/wedding.webp";
import birthday from "../assets/Birthday.jpg";
import baby from "../assets/BabyShower.webp";

export default function Carousel() {
  const slides = [
    {
      img: wedding,
      title: "Elegant Wedding Decorations",
      subtitle: "Make your big day unforgettable",
    },
    {
      img: birthday,
      title: "Birthday Celebrations",
      subtitle: "Fun, vibrant and memorable setups",
    },
    {
      img: baby,
      title: "Baby Shower Bliss",
      subtitle: "Soft and beautiful themed decor",
    },
  ];

  const [index, setIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="w-full max-w-7xl mx-auto h-[520px] overflow-hidden rounded-2xl shadow-lg relative">

      {/* SLIDER */}
      <div
        className="flex transition-transform duration-700 ease-in-out h-full"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {slides.map((slide, i) => (
          <div key={i} className="w-full h-full relative flex-shrink-0">

            <img
              src={slide.img}
              className="w-full h-full object-cover"
            />

            {/* DARK OVERLAY */}
            <div className="absolute inset-0 bg-black/40"></div>

            {/* TEXT */}
            <div className="absolute inset-0 flex flex-col justify-center items-center text-white text-center px-4">

              <h2 className="text-3xl md:text-5xl font-bold">
                {slide.title}
              </h2>

              <p className="mt-3 text-lg">
                {slide.subtitle}
              </p>

            </div>

          </div>
        ))}
      </div>

      {/* DOTS */}
      <div className="absolute bottom-5 w-full flex justify-center gap-2">
        {slides.map((_, i) => (
          <div
            key={i}
            className={`h-2.5 w-2.5 rounded-full ${
              i === index ? "bg-white" : "bg-gray-400"
            }`}
          />
        ))}
      </div>

    </div>
  );
}