import express from "express";
import Razorpay from "razorpay";
import cors from "cors";
import bookingRoutes from "./routes/bookingRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import paymentProofRoute from "./paymentProofRoute.js";


const RazorpayInstance = Razorpay.default || Razorpay;
const app = express();

// ✅ MIDDLEWARE
app.use(cors());
app.use(express.json());

// ✅ ROUTES
app.use("/api/bookings", bookingRoutes);

app.use("/api/payment", paymentProofRoute);

app.use("/uploads", express.static("uploads"));

app.use("/api/users", userRoutes);

// ✅ SERVER
const PORT = 5000;

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});

const razorpay = new RazorpayInstance({
  key_id: "rzp_test_SgWyXYGPzcL5Yq",
  key_secret: "hGJC0p39MBUkzPhGHv2VSb6I",
});

app.post("/api/payment/order", async (req, res) => {
  console.log("PAYMENT API CALLED");

  const { amount } = req.body;

  try {
    const order = await razorpay.orders.create({
      amount: amount * 100,
      currency: "INR",
    });

    res.json(order);
  } catch (err) {
    console.error(err);
    res.status(500).send("Order creation failed");
  }
});