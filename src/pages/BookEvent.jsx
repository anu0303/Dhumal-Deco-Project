import { useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import Sidebar from "../components/Sidebar";
import { toast } from "react-toastify";

import {
  User,
  Phone,
  FileText,
  Calendar,
  MapPin,
  Users,
  Box,
} from "lucide-react";

export default function BookEvent() {
  const location = useLocation();
  const navigate = useNavigate();

  const user = JSON.parse(localStorage.getItem("user")); // ✅ REAL USER

  const selectedDesign = location.state?.selectedDesign;
  const eventType = location.state?.eventType;

  const [formData, setFormData] = useState({
    name: user?.name || "",
    contact: "",
    eventType: eventType || "",
    date: "",
    venue: "",
    guests: "",
    package: "",
    paymentMethod: "",
    paidAmount: "",
    paymentStatus: "Pending",
  });

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // ✅ BASIC VALIDATION (REAL WEBSITE BEHAVIOR)
    if (
      !formData.name ||
      !formData.contact ||
      !formData.eventType ||
      !formData.date ||
      !formData.venue ||
      !formData.guests ||
      !formData.package ||
      !formData.paymentMethod
    ) {
      toast.error("Please fill all fields ❌");
      return;
    }

    try {
      const finalData = {
        ...formData,
        email: user?.email, // ✅ VERY IMPORTANT (user-specific)
        paymentStatus: "Pending",
        paidAmount: 0,
      };

      const res = await fetch("http://localhost:5000/api/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(finalData),
      });

      const data = await res.json();

      if (res.ok) {
        toast.success("Booking created successfully 🎉");

        localStorage.setItem(
          "notification",
          `Booking confirmed for ${finalData.eventType}`
        );

        // ✅ REAL WEBSITE FLOW
        if (formData.paymentMethod === "UPI") {
          navigate("/payments"); // go to payment page
        } else {
          toast.success("Booking confirmed! Pay at venue."); 
          navigate("/notifications"); // cash → later followup
        }

      } else {
        toast.error(data.message || "Something went wrong ❌");
      }
    } catch (error) {
      console.error(error);
      toast.error("Server error ❌");
    }
  };

  return (
    <div className="min-h-screen bg-[#f3eef7] flex">
      <Sidebar active="book" />

      <div className="flex-1 p-10">
        <div className="max-w-3xl mx-auto">
          <form onSubmit={handleSubmit}>
            <div className="bg-white p-8 rounded-2xl shadow">

              <h2 className="text-2xl font-semibold mb-2">
                Book Your Event
              </h2>

              <p className="text-gray-500 mb-6">
                Fill out the form to request your event decoration booking
              </p>

              {/* SELECTED DESIGN */}
              {selectedDesign && (
                <div className="mb-4">
                  <p className="text-sm text-gray-500 mb-2">
                    Selected Design
                  </p>
                  <img
                    src={selectedDesign}
                    className="h-40 rounded-lg shadow"
                  />
                </div>
              )}

              {/* FORM FIELDS */}
              <div className="grid grid-cols-2 gap-5">

                <div className="relative">
                  <User className="absolute left-3 top-3 text-gray-400" size={18} />
                  <input
                    type="text"
                    name="name"
                    placeholder="Customer Name"
                    value={formData.name}
                    onChange={handleChange}
                    className="w-full border pl-10 pr-3 py-3 rounded-lg"
                    required
                  />
                </div>

                <div className="relative">
                  <Phone className="absolute left-3 top-3 text-gray-400" size={18} />
                  <input
                    type="text"
                    name="contact"
                    placeholder="Contact Number"
                    value={formData.contact}
                    onChange={handleChange}
                    className="w-full border pl-10 pr-3 py-3 rounded-lg"
                    required
                  />
                </div>

                <div className="relative">
                  <FileText className="absolute left-3 top-3 text-gray-400" size={18} />
                  <select
                    name="eventType"
                    value={formData.eventType}
                    onChange={handleChange}
                    className="w-full border pl-10 pr-3 py-3 rounded-lg"
                  >
                    <option value="">Select event type</option>
                    <option>Wedding</option>
                    <option>Birthday</option>
                    <option>Engagement</option>
                    <option>Anniversary</option>
                    <option>Baby Shower</option>
                    <option>Munj Ceremony</option>
                  </select>
                </div>

                <div className="relative">
                  <Calendar className="absolute left-3 top-3 text-gray-400" size={18} />
                  <input
                    type="date"
                    name="date"
                    value={formData.date}
                    onChange={handleChange}
                    className="w-full border pl-10 pr-3 py-3 rounded-lg"
                    required
                  />
                </div>

                <div className="relative">
                  <MapPin className="absolute left-3 top-3 text-gray-400" size={18} />
                  <input
                    type="text"
                    name="venue"
                    placeholder="Venue"
                    value={formData.venue}
                    onChange={handleChange}
                    className="w-full border pl-10 pr-3 py-3 rounded-lg"
                    required
                  />
                </div>

                <div className="relative">
                  <Users className="absolute left-3 top-3 text-gray-400" size={18} />
                  <input
                    type="number"
                    name="guests"
                    placeholder="Number of Guests"
                    value={formData.guests}
                    onChange={handleChange}
                    className="w-full border pl-10 pr-3 py-3 rounded-lg"
                    required
                  />
                </div>

              </div>

              {/* PACKAGE */}
              <div className="mt-5">
                <label className="text-sm text-gray-600">Select Package</label>
                <div className="relative mt-1">
                  <Box className="absolute left-3 top-3 text-gray-400" size={18} />
                  <select
                    name="package"
                    value={formData.package}
                    onChange={handleChange}
                    className="w-full border pl-10 pr-3 py-3 rounded-lg"
                    required
                  >
                    <option value="">Select a package</option>
                    <option>Wedding Elegance - ₹1,50,000</option>
                    <option>Birthday Celebration - ₹40,000</option>
                    <option>Baby Shower Bliss - ₹25,000</option>
                    <option>Corporate Professional - ₹80,000</option>
                    <option>Anniversary Special - ₹50,000</option>
                    <option>Engagement Romance - ₹60,000</option>
                  </select>
                </div>
              </div>

              {/* PAYMENT */}
              <div className="mt-5">
                <label className="text-sm text-gray-600">Payment Method</label>
                <select
                  name="paymentMethod"
                  value={formData.paymentMethod}
                  onChange={handleChange}
                  className="w-full border py-3 px-3 rounded-lg mt-1"
                  required
                >
                  <option value="">Select payment method</option>
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                </select>
              </div>

              {/* BUTTONS */}
              <div className="flex gap-4 mt-6">
                <button
                  type="submit"
                  className="flex-1 bg-gradient-to-r from-purple-500 to-pink-500 text-white py-3 rounded-lg font-medium"
                >
                  Submit Booking
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setFormData({
                      name: user?.name || "",
                      contact: "",
                      eventType: "",
                      date: "",
                      venue: "",
                      guests: "",
                      package: "",
                      paymentMethod: "",
                      paidAmount: "",
                      paymentStatus: "Pending",
                    })
                  }
                  className="px-6 border rounded-lg"
                >
                  Clear
                </button>
              </div>

            </div>
          </form>

          <div className="mt-6 bg-blue-100 text-blue-700 p-4 rounded-lg text-sm">
            <b>Note:</b> After submitting your booking request, our team will review it and contact you within 24 hours.
          </div>

        </div>
      </div>
    </div>
  );
}