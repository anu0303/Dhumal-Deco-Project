import express from "express";
import { q } from "../notificationService.js";
import { requireCustomer, requireAdmin, optionalAuth } from "../auth.js";

const router = express.Router();

// ✅ Customer notifications (only the logged-in customer's own)
router.get("/mine", requireCustomer, async (req, res) => {
  try {
    const rows = await q(
      `SELECT * FROM notifications
       WHERE recipient = 'customer' AND email = ?
       ORDER BY created_at DESC, id DESC`,
      [req.auth.email]
    );
    res.json(rows);
  } catch (err) {
    console.error("❌ Notification fetch error:", err);
    res.status(500).json({ error: "DB error" });
  }
});

// ✅ Admin notifications
router.get("/admin", requireAdmin, async (req, res) => {
  try {
    const rows = await q(
      `SELECT * FROM notifications
       WHERE recipient = 'admin'
       ORDER BY created_at DESC, id DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error("❌ Admin notification fetch error:", err);
    res.status(500).json({ error: "DB error" });
  }
});

// ✅ Mark all as read (customer)
router.put("/mine/read-all", requireCustomer, async (req, res) => {
  try {
    await q(`UPDATE notifications SET is_read = 1 WHERE recipient = 'customer' AND email = ?`, [req.auth.email]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Update failed" });
  }
});

// ✅ Mark all as read (admin)
router.put("/admin/read-all", requireAdmin, async (req, res) => {
  try {
    await q(`UPDATE notifications SET is_read = 1 WHERE recipient = 'admin'`);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Update failed" });
  }
});

// ✅ Mark one as read (the customer's own, or any admin one for the admin)
router.put("/:id/read", optionalAuth, async (req, res) => {
  const auth = req.auth;
  if (!auth) return res.status(401).json({ error: "Please log in again" });
  try {
    if (auth.role === "admin") {
      await q(`UPDATE notifications SET is_read = 1 WHERE id = ? AND recipient = 'admin'`, [req.params.id]);
    } else {
      await q(`UPDATE notifications SET is_read = 1 WHERE id = ? AND recipient = 'customer' AND email = ?`, [
        req.params.id,
        auth.email,
      ]);
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Update failed" });
  }
});

export default router;
