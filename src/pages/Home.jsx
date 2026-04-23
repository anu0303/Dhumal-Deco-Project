import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import Carousel from "../components/Carousel";
import Categories from "../components/Categories";
import Packages from "../components/Packages";
import Footer from "../components/Footer";

export default function Home() {
  const navigate = useNavigate();

  return (
    <div className="bg-gradient-to-br from-purple-50 via-white to-pink-50 min-h-screen">

      {/* NAVBAR */}
      <Navbar />

      {/* MAIN CONTAINER */}
      <div className="max-w-7xl mx-auto">

        {/* HERO SECTION */}
        <div className="text-center mt-24 px-6 relative">

          {/* Glow background */}
          <div className="absolute inset-0 flex justify-center -z-10">
            <div className="w-[500px] h-[300px] bg-purple-200 rounded-full blur-3xl opacity-30"></div>
          </div>

          <h1 className="text-5xl md:text-6xl font-bold text-gray-800 leading-tight">
            Plan Your{" "}
            <span className="bg-gradient-to-r from-purple-600 to-pink-500 bg-clip-text text-transparent">
              Perfect Event
            </span>{" "}
            Decoration
          </h1>

          <p className="text-gray-500 mt-4 text-lg max-w-2xl mx-auto">
            Transform your special moments into unforgettable memories with our professional decoration services
          </p>

          {/* BUTTONS */}
          <div className="mt-8 flex justify-center gap-4">

            <button
              onClick={() => navigate("/book")}
              className="bg-gradient-to-r from-purple-500 to-pink-500 text-white px-8 py-3 rounded-xl shadow-lg text-lg transition transform hover:scale-105 active:scale-95"
            >
              Book Event
            </button>

            <button
              onClick={() => navigate("/packages")}
              className="border border-pink-500 text-pink-500 px-6 py-2 rounded-lg transition-all duration-300 hover:bg-pink-500 hover:text-white hover:scale-105"
            >
              View Packages
            </button>
          </div>

        </div>

        {/* SECTIONS */}
        <div className="mt-16 px-6">
          <Carousel />
        </div>

        <div className="mt-20 px-6">
          <Categories />
        </div>

        <div className="mt-20 px-6">
          <Packages />
        </div>

      </div>

      {/* FOOTER */}
      <div className="mt-16">
        <Footer />
      </div>

    </div>
  );
}