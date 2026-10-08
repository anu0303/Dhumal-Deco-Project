import express from "express";
import multer from "multer";
import db from "./db.js";
import { notify, getAmount, rupees } from "./notificationService.js";

const router = express.Router();

// STORAGE CONFIG
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/");
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

const upload = multer({ storage });

// ROUTE: customer uploads UPI payment screenshot
router.post("/proof", upload.single("proof"), (req, res) => {
  const { bookingId } = req.body;

  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded" });
  }

  console.log("Booking:", bookingId);
  console.log("File:", req.file.filename);

  // ✅ Save the screenshot name + mark booking for admin verification
  db.query(
    `UPDATE bookings SET paymentStatus = 'Verification Pending', proofFile = ? WHERE id = ?`,
    [req.file.filename, bookingId],
    (err) => {
      if (err) {
        console.error("❌ Proof save failed:", err);
        return res.status(500).json({ error: "Upload failed" });
      }

      db.query("SELECT * FROM bookings WHERE id = ?", [bookingId], async (err2, rows) => {
        const b = rows?.[0];
        if (!err2 && b) {
          const amount = rupees(getAmount(b.package));
          await notify({
            bookingId,
            recipient: "customer",
            email: b.email,
            type: "Verification",
            title: "Verification Pending",
            message: `We received your payment screenshot for ${b.eventType} (${amount}). Admin will verify it shortly.`,
          });
          await notify({
            bookingId,
            recipient: "admin",
            type: "Verification",
            title: "Payment Proof Uploaded",
            message: `${b.name} uploaded a UPI screenshot for ${b.eventType} (${amount}). Please verify.`,
          });
        }

        res.json({ success: true, file: req.file.filename });
      });
    }
  );
});

export default router;
