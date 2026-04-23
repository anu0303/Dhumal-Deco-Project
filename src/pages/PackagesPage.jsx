import Sidebar from "../components/Sidebar";
import { useNavigate } from "react-router-dom";

import wedding from "../assets/marriage.webp";
import birthday from "../assets/Birthday.jpg";
import baby from "../assets/BabyShower.webp";
import anniversary from "../assets/Anniversary.jpg";
import corporate from "../assets/Corporate.jpg";
import engagement from "../assets/Enagagement.jpg";

export default function PackagesPage() {
  const navigate = useNavigate();

  const packages = [
    { img: wedding, title: "Marriage", type: "marriage", price: "₹1,50,000" },
    { img: birthday, title: "Birthday", type: "birthday", price: "₹40,000" },
    { img: baby, title: "Baby Shower", type: "baby-shower", price: "₹25,000" },
    { img: anniversary, title: "Anniversary", type: "anniversary", price: "₹50,000" },
    { img: corporate, title: "Munj Ceremony", type: "munj-ceremony", price: "₹30,000" },
    { img: engagement, title: "Engagement", type: "engagement", price: "₹60,000" },
  ];

  return (
    <div className="min-h-screen bg-[#f3eef7] flex">
      <Sidebar active="packages" />

      <div className="flex-1 p-10">
        <h2 className="text-xl font-semibold mb-6">
          Event Decoration Packages
        </h2>

        <div className="grid grid-cols-3 gap-8">
          {packages.map((p, i) => (
            <div
              key={i}
              className="bg-white rounded-2xl shadow-md overflow-hidden hover:scale-105 transition"
            >
              <img src={p.img} className="h-60 w-full object-cover" />

              <div className="p-5">
                <h3 className="font-semibold text-lg text-gray-800">
                  {p.title}
                </h3>

                <p className="text-purple-600 font-bold mt-1">
                  {p.price}
                </p>

                <button
                  onClick={() => navigate(`/package/${p.type}`)}
                  className="mt-4 w-full bg-gradient-to-r from-purple-500 to-pink-500 text-white py-2.5 rounded-lg"
                >
                  View Details
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}