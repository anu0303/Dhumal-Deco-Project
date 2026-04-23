import { useEffect, useState } from "react";
import Sidebar from "../components/Sidebar";
import { toast } from "react-toastify";

export default function Payments() {
  const [bookings, setBookings] = useState([]);
  const [showQR, setShowQR] = useState(null);
  const [loadingId, setLoadingId] = useState(null);
  const [proofFile, setProofFile] = useState(null);

  const [verifyingId, setVerifyingId] = useState(null);
  const [successId, setSuccessId] = useState(null);

  const user = JSON.parse(localStorage.getItem("user"));

  useEffect(() => {
    if (!user) return;

    fetch(`http://localhost:5000/api/bookings/user/${user.email}`)
      .then((res) => res.json())
      .then((data) => {
        setBookings(data);
      });
  }, []);

  const getAmount = (pkg) => {
    const match = pkg?.match(/₹([\d,]+)/);
    return match ? parseInt(match[1].replace(/,/g, "")) : 0;
  };

  const handlePayment = async (booking) => {
    const total = getAmount(booking.package);

    if (!total || total <= 0) {
      toast.error("Invalid amount ❌");
      return;
    }

    setLoadingId(booking.id);

    try {
      const res = await fetch("http://localhost:5000/api/payment/order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ amount: total }),
      });

      const order = await res.json();

      if (!order.id) {
        toast.error("Payment failed ❌");
        setLoadingId(null);
        return;
      }

      const options = {
        key: "rzp_test_SgWyXYGPzcL5Yq",
        amount: order.amount,
        currency: "INR",
        name: "DhumalDeco",
        description: booking.eventType,
        order_id: order.id,

        prefill: {
          name: user?.name,
          email: user?.email,
          contact: "9999999999",
        },

        handler: async function () {
          await fetch(
            `http://localhost:5000/api/bookings/${booking.id}`,
            {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                paymentStatus: "Paid",
                paidAmount: total,
              }),
            }
          );

          toast.success("Payment Successful ✅");
          window.location.reload();
        },

        modal: {
          ondismiss: function () {
            setShowQR(booking.id); // 👈 important
            setLoadingId(null);
            toast.info("You can complete payment via QR");
          },
        },

        theme: {
          color: "#7c3aed",
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();

    } catch (err) {
      console.error(err);
      toast.error("Something went wrong ❌");
      setLoadingId(null);
    }
  };

  const handleQRConfirm = async (booking, file) => {
  if (!file) {
    toast.error("Upload screenshot first 📸");
    return;
  }

  const formData = new FormData();
  formData.append("proof", file);
  formData.append("bookingId", booking.id);

  try {
    const res = await fetch("http://localhost:5000/api/payment/proof", {
      method: "POST",
      body: formData,
    });

    if (!res.ok) throw new Error();

    setBookings((prev) =>
      prev.map((b) =>
        b.id === booking.id
          ? { ...b, paymentStatus: "Verification Pending" }
          : b
      )
    );

    toast.success("Proof uploaded ✅");
    setShowQR(null);
    setProofFile(null);

  } catch {
    toast.error("Upload failed ❌");
  }
};

  return (
    <div className="min-h-screen bg-[#f3eef7] flex">
      <Sidebar active="payments" />

      <div className="flex-1 p-10">
        <h2 className="text-2xl font-semibold mb-6">My Payments</h2>

        <div className="grid grid-cols-2 gap-6">
          {bookings.map((booking) => {
            const total = getAmount(booking.package);

            return (
              <div
                key={booking.id}
                className="p-6 rounded-2xl shadow-md bg-white transition transform hover:-translate-y-1 hover:shadow-xl"
              >

                <div className="flex justify-between mb-3">
                  <h3 className="font-semibold text-lg">
                    {booking.eventType}
                  </h3>

                  <span className={`text-xs px-3 py-1 rounded-full ${
                    booking.paymentStatus === "Paid"
                      ? "bg-green-100 text-green-700"
                      : booking.paymentStatus === "Verification Pending"
                      ? "bg-blue-100 text-blue-700"
                      : "bg-gray-100 text-gray-600"
                  }`}>
                    {booking.paymentStatus}
                  </span>
                </div>

                <p className="text-sm text-gray-600 mb-1">
                  Package: {booking.package}
                </p>

                <p className="text-sm text-gray-600 mb-4">
                  Amount: ₹{total}
                </p>

                {booking.paymentStatus === "Paid" ? (
                  <button
                    disabled
                    className="w-full bg-green-500 text-white py-2 rounded-lg"
                  >
                    Payment Completed ✅
                  </button>
                ) : booking.paymentStatus === "Verification Pending" ? (
                  <button
                    disabled
                    className="w-full bg-blue-500 text-white py-2 rounded-lg"
                  >
                    Verification Pending ⏳
                  </button>
                ) : (
                  <button
                    onClick={() => handlePayment(booking)}
                    className="w-full bg-purple-600 text-white py-2 rounded-lg"
                    disabled={loadingId === booking.id}
                  >
                    {loadingId === booking.id
                      ? "Processing..."
                      : "Pay via UPI"}
                  </button>
                )}

                <p className="text-xs text-gray-400 text-center mt-2">
                  🔒 Secure payment
                </p>

              </div>
            );
          })}
        </div>
      </div>

      {/* ✅ GLOBAL QR MODAL (FIXED POSITION) */}
      {showQR && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center">

          {/* BLUR BACKGROUND */}
          <div className="absolute inset-0 bg-black/50 backdrop-blur-md"></div>

          {/* MODAL */}
          <div className="relative bg-white w-[400px] rounded-2xl p-6 shadow-2xl text-center flex flex-col items-center z-10">

            <button
              onClick={() => setShowQR(null)}
              className="absolute top-3 right-4 text-gray-400 text-lg"
            >
              ✕
            </button>

            <h2 className="text-xl font-semibold mb-2">
              Complete Payment
            </h2>

            <p className="text-sm text-gray-500 mb-4">
              Scan QR using any UPI app
            </p>

            <img
              src="/upi-qr.jpeg"
              alt="QR"
              className="w-60 h-60 mb-4 rounded-lg shadow-md"
            />

            <input
            type="file"
            accept="image/*"
            onChange={(e) => setProofFile(e.target.files[0])}
            className="mt-3 text-sm"
/>

            <p className="text-gray-500 text-sm">Amount to pay</p>
            <p className="text-3xl font-bold text-purple-600 mb-4">
              ₹{getAmount(bookings.find(b => b.id === showQR)?.package)}
            </p>

            <button
              onClick={() =>
                handleQRConfirm(booking, proofFile)(
                  bookings.find(b => b.id === showQR)
                )
              }
              className="w-full bg-purple-600 text-white py-2 rounded-lg"
            >
              I have paid
            </button>

          </div>
        </div>
      )}
    </div>
  );
}