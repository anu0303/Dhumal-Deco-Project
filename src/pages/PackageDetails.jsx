import { useParams, useNavigate } from "react-router-dom";
import { useState } from "react";
import Sidebar from "../components/Sidebar";

/* MARRIAGE */
import hindu from "../assets/hindu.jpg";
import christian from "../assets/christian.jpg";
import haldi from "../assets/haldi.webp";
import mehendi from "../assets/mehendi.webp";
import wedding from "../assets/wedding.webp";

/* BIRTHDAY */
import b1 from "../assets/Birthday.jpg";
import b2 from "../assets/Birthday1.jpg";
import b3 from "../assets/Birthday2.jpg";
import b4 from "../assets/Birthday3.jpg";

/* BABY SHOWER */
import bs1 from "../assets/BabyShower.webp";
import bs2 from "../assets/BabyShower1.jpg";
import bs3 from "../assets/BabyShower2.jpg";
import bs4 from "../assets/BabyShower3.jpg";

/* ANNIVERSARY */
import a1 from "../assets/Anniversary.jpg";
import a2 from "../assets/Anniversary2.jpg";
import a3 from "../assets/Anniversary3.jpg";
import a4 from "../assets/Anniversary4.jpg";
import a5 from "../assets/Anniversary5.jpg";

/* ENGAGEMENT */
import e1 from "../assets/engagement.jpg";
import e2 from "../assets/engagement1.jpg";
import e3 from "../assets/engagement2.jpg";

/* MUNJ */
import m1 from "../assets/mj.jpg";
import m2 from "../assets/mj1.jpg";
import m3 from "../assets/mj2.jpg";

/* CORPORATE */
import corporate from "../assets/Corporate.jpg";

export default function PackageDetails() {
  const { type } = useParams();
  const navigate = useNavigate();
  const [preview, setPreview] = useState(null); // 🔥 NEW

  const getImages = () => {
    switch (type) {
      case "marriage":
        return [hindu, christian, haldi, mehendi, wedding];
      case "birthday":
        return [b1, b2, b3, b4];
      case "baby-shower":
        return [bs1, bs2, bs3, bs4];
      case "anniversary":
        return [a1, a2, a3, a4, a5];
      case "engagement":
        return [e1, e2, e3];
      case "munj-ceremony":
        return [m1, m2, m3];
      default:
        return [corporate];
    }
  };

  const images = getImages();

  return (
    <div className="min-h-screen bg-[#f3eef7] flex">
      <Sidebar />

      <div className="flex-1 p-10">

        <h2 className="text-3xl font-bold capitalize mb-6">
          {type.replace("-", " ")} Decoration
        </h2>

        {/* HERO */}
        {images.length > 0 && (
          <div className="w-full h-[380px] overflow-hidden rounded-xl shadow mb-8">
            <img
              src={images[0]}
              className="w-full h-full object-contain bg-white"
            />
          </div>
        )}

        {/* GALLERY */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
          {images.map((img, i) => (
            <div key={i} className="relative group">

              {/* IMAGE CONTAINER */}
              <div
                onClick={() => setPreview(img)} // 🔥 CLICK TO PREVIEW
                className="w-full h-[260px] bg-white flex items-center justify-center rounded-xl shadow cursor-pointer"
              >
                <img
                  src={img}
                  className="max-h-full max-w-full object-contain transition duration-300 group-hover:scale-105"
                />
              </div>

              {/* BOOK BUTTON */}
              <button
                onClick={() => {
  const user = JSON.parse(localStorage.getItem("user"));

  if (!user) {
    navigate("/login", {
      state: {
        from: "/book",
        eventType: type,
        selectedDesign: img,
      },
    });
  } else {
    navigate("/book", {
      state: {
        eventType: type,
        selectedDesign: img,
      },
    });
  }
}}
                className="absolute inset-0 bg-black bg-opacity-50 text-white opacity-0 group-hover:opacity-100 transition flex items-center justify-center rounded-xl"
              >
                Book This Design
              </button>

            </div>
          ))}
        </div>

        {/* 🔥 FULL SCREEN PREVIEW */}
        {preview && (
          <div
            onClick={() => setPreview(null)}
            className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50"
          >
            <img
              src={preview}
              className="max-h-[85%] max-w-[90%] object-contain rounded-lg shadow-lg bg-white"
            />
          </div>
        )}

      </div>
    </div>
  );
}