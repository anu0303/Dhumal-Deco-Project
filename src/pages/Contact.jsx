import Sidebar from "../components/Sidebar";
import { Mail, Phone, MapPin } from "lucide-react";

export default function Contact() {
  return (
    <div className="min-h-screen bg-[#f3eef7] flex">

      {/* SIDEBAR */}
      <Sidebar />

      {/* MAIN */}
      <div className="flex-1 p-10">

        <div className="max-w-4xl mx-auto">

          {/* HEADER */}
          <div className="mb-8">
            <h2 className="text-2xl font-semibold">
              Contact Us
            </h2>
            <p className="text-gray-500">
              Get in touch with us for any queries or custom decoration requests
            </p>
          </div>

          {/* GRID */}
          <div className="grid md:grid-cols-2 gap-6">

            {/* LEFT - INFO */}
            <div className="bg-white p-6 rounded-2xl shadow space-y-4">

              <div className="flex items-center gap-3">
                <Mail className="text-purple-600" />
                <span>support@dhumaldeco.com</span>
              </div>

              <div className="flex items-center gap-3">
                <Phone className="text-purple-600" />
                <span>+91 9876543210</span>
              </div>

              <div className="flex items-center gap-3">
                <MapPin className="text-purple-600" />
                <span>Goa, India</span>
              </div>

            </div>

            {/* RIGHT - FORM */}
            <div className="bg-white p-6 rounded-2xl shadow">

              <h3 className="font-semibold mb-4">
                Send a Message
              </h3>

              <div className="space-y-4">

                <input
                  type="text"
                  placeholder="Your Name"
                  className="w-full border p-3 rounded-lg"
                />

                <input
                  type="email"
                  placeholder="Your Email"
                  className="w-full border p-3 rounded-lg"
                />

                <textarea
                  placeholder="Your Message"
                  rows="4"
                  className="w-full border p-3 rounded-lg"
                ></textarea>

                <button className="w-full bg-gradient-to-r from-purple-500 to-pink-500 text-white py-3 rounded-lg">
                  Send Message
                </button>

              </div>

            </div>

          </div>

        </div>

      </div>

    </div>
  );
}