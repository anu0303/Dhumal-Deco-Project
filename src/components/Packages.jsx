import { useNavigate } from "react-router-dom";

import wedding from "../assets/marriage.webp";
import birthday from "../assets/Birthday.jpg";
import baby from "../assets/BabyShower.webp";
import anniversary from "../assets/Anniversary.jpg";
import corporate from "../assets/Corporate.jpg";
import engagement from "../assets/Enagagement.jpg";

export default function Packages() {
  const navigate = useNavigate();

  const packages = [
    { img: wedding, title: "Marriage", price: "₹1,50,000" },
    { img: birthday, title: "Birthday", price: "₹40,000" },
    { img: baby, title: "Baby Shower", price: "₹25,000" },
    { img: anniversary, title: "Anniversary", price: "₹50,000" },
    { img: corporate, title: "Munj Ceremony", price: "₹30,000" },
    { img: engagement, title: "Engagement", price: "₹60,000" },
  ];

  return (
    <div>

      <div className="text-center mb-10">
        <h2 className="text-2xl font-bold text-gray-800">
          Featured Decoration Packages
        </h2>
        <p className="text-gray-500 mt-2">
          Explore our most popular event setups
        </p>
      </div>

      <div className="grid grid-cols-3 gap-8">

        {packages.map((p, i) => (
          <div
            key={i}
            className="bg-white rounded-2xl shadow-md overflow-hidden"
          >

            <img src={p.img} className="h-60 w-full object-cover" />

            <div className="p-5">

              <h3 className="font-semibold text-lg">{p.title}</h3>

              <p className="text-purple-600 font-bold mt-1">
                {p.price}
              </p>

              {/* RESTORED BUTTON */}
              <button
                onClick={() =>
                  navigate(`/package/${p.title
                    .toLowerCase()
                    .replace(/\s/g, "-")}`)
                }
                className="mt-4 w-full bg-gradient-to-r from-purple-500 to-pink-500 text-white py-2.5 rounded-lg"
              >
                View Details
              </button>

            </div>

          </div>
        ))}

      </div>

    </div>
  );
}