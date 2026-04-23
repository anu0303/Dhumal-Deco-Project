import Sidebar from "../components/Sidebar";

import haldi from "../assets/haldi.webp";
import mehendi from "../assets/mehendi.webp";
import engagement from "../assets/engagement.jpg";
import wedding from "../assets/wedding.webp";

export default function HinduWedding() {
  const events = [
    { name: "Engagement", img: engagement },
    { name: "Mehendi Ceremony", img: mehendi },
    { name: "Haldi Ceremony", img: haldi },
    { name: "Wedding Ceremony", img: wedding },
  ];

  return (
    <div className="min-h-screen bg-[#f3eef7] flex">
      
      {/* SIDEBAR */}
      <Sidebar />

      {/* CONTENT */}
      <div className="flex-1 p-10">

        <h2 className="text-2xl font-semibold mb-6">
          Hindu Wedding Events
        </h2>

        <img src={mehendi} alt="test" className="w-40 mb-4" />

        <div className="grid grid-cols-2 gap-6">

          {events.map((e, i) => (
            <div
              key={i}
              className="bg-white rounded-xl shadow overflow-hidden hover:scale-105 transition"
            >
              <img
                src={e.img}
                alt={e.name}
                className="h-[300px] w-full object-cover"
              />

              <div className="p-4 font-medium text-gray-800">
                {e.name}
              </div>
            </div>
          ))}

        </div>

      </div>

    </div>
  );
}