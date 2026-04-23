import express from "express";
import db from "../db.js";

const router = express.Router();

// CREATE BOOKING (FIXED)
router.post("/", (req, res) => {
  console.log("📥 DATA RECEIVED:", req.body);

  const {
    name,
    contact,
    eventType,
    date,
    venue,
    guests,
    package: pkg,
    paymentMethod,
    paidAmount,
    email, // ✅ FIXED
  } = req.body;

  const method = paymentMethod || "Cash";
  const paid = Number(paidAmount) || 0;
  const status = paid > 0 ? "Paid" : "Pending";

  const sql = `
    INSERT INTO bookings 
    (name, contact, eventType, date, venue, guests, package, paymentMethod, paidAmount, paymentStatus, email) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  db.query(
    sql,
    [name, contact, eventType, date, venue, guests, pkg, method, paid, status, email],
    (err) => {
      if (err) {
        console.error("❌ DB ERROR:", err);
        return res.status(500).json({ message: "Database error" });
      }
      res.json({ message: "Booking added successfully ✅" });
    }
  );
});

// ✅ GET ALL BOOKINGS (ADMIN / DEBUG)
router.get("/", (req, res) => {
  db.query("SELECT * FROM bookings ORDER BY id DESC", (err, result) => {
    if (err) return res.status(500).json(err);
    res.json(result);
  });
});

// ✅ GET USER-SPECIFIC BOOKINGS (VERY IMPORTANT)
router.get("/user/:email", (req, res) => {
  const { email } = req.params;

  const sql = "SELECT * FROM bookings WHERE email = ? ORDER BY id DESC";

  db.query(sql, [email], (err, result) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: "DB error" });
    }
    res.json(result);
  });
});

// ✅ DELETE BOOKING
router.delete("/:id", (req, res) => {
  const { id } = req.params;

  db.query("DELETE FROM bookings WHERE id = ?", [id], (err) => {
    if (err) {
      console.error("❌ Delete error:", err);
      return res.status(500).json({ message: "Delete failed" });
    }

    res.json({ message: "Booking deleted successfully ✅" });
  });
});

// ✅ UPDATE PAYMENT STATUS
router.put("/:id", (req, res) => {
  const { id } = req.params;
  const { paidAmount, paymentStatus } = req.body;

  const sql = `
    UPDATE bookings 
    SET paidAmount = ?, paymentStatus = ?
    WHERE id = ?
  `;

  db.query(sql, [paidAmount, paymentStatus, id], (err) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: "Update failed" });
    }

    res.json({ message: "Payment updated successfully" });
  });
});

export default router;