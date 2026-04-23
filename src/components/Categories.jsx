<div className="text-center mb-10">
  <h2 className="text-2xl font-bold text-gray-800">
    Explore Event Categories
  </h2>
  <p className="text-gray-500 mt-2">
    Choose decorations based on your special occasion
  </p>
</div>

import wedding from "../assets/marriage.webp";
import birthday from "../assets/Birthday.jpg";
import baby from "../assets/BabyShower.webp";
import corporate from "../assets/Corporate.jpg";
import anniversary from "../assets/Anniversary.jpg";
import engagement from "../assets/Enagagement.jpg"; 

export default function Categories() {
  const data = [
    { title: "Wedding", img: wedding },
    { title: "Birthday", img: birthday },
    { title: "Baby Shower", img: baby },
    { title: "Corporate", img: corporate },
    { title: "Anniversary", img: anniversary },
    { title: "Engagement", img: engagement },
  ];

  return (
    <div className="mt-16 text-center">

      <h2 className="text-2xl font-bold text-gray-800">
        Event Categories
      </h2>

      <p className="text-gray-500 mt-1">
        Professional decoration services for every occasion
      </p>

      {/* CARDS */}
      <div className="flex flex-wrap justify-center gap-4 mt-8 px-4">

        {data.map((item, index) => (
          <div
            key={index}
            className="relative w-40 h-24 rounded-lg overflow-hidden shadow-md cursor-pointer"
          >
            <img
              src={item.img}
              className="w-full h-full object-cover"
            />

            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
              <p className="text-white font-semibold text-sm">
                {item.title}
              </p>
            </div>
          </div>
        ))}

      </div>

    </div>
  );
}