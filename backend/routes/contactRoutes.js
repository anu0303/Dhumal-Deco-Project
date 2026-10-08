import express from "express";
import { q } from "../notificationService.js";
import { sendEmail, ADMIN_EMAIL } from "../mailer.js";
import { optionalAuth } from "../auth.js";

const router = express.Router();

// ✅ Contact form on the website → saved for the admin panel + emailed to Dhumal Decorator
router.post("/", optionalAuth, async (req, res) => {
  let name = String(req.body.name || "").trim().slice(0, 100);
  let email = String(req.body.email || "").trim().toLowerCase().slice(0, 255);

  // Logged-in customer → always their account's name and email (a typo can't send the reply elsewhere)
  if (req.auth?.role === "customer") {
    const [account] = await q("SELECT name, email FROM users WHERE email = ?", [req.auth.email]).catch(() => []);
    if (account) {
      name = account.name;
      email = account.email.toLowerCase();
    }
  } else {
    // Visitor → the email must be typed twice and match
    const confirm = String(req.body.confirmEmail || "").trim().toLowerCase();
    if (confirm !== email) return res.status(400).json({ message: "The two emails don't match — please check for a typo" });
  }
  const message = String(req.body.message || "").trim().slice(0, 1000);
  const phone = String(req.body.phone || "").replace(/\D/g, "").slice(0, 10);
  if (phone && !/^[6-9]\d{9}$/.test(phone)) return res.status(400).json({ message: "Please enter a valid 10-digit mobile number" });

  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(email) || message.length < 10) {
    return res.status(400).json({ message: "Please enter your name, a valid email and a message (10+ characters)" });
  }

  try {
    await q(
      `INSERT INTO notifications (booking_id, recipient, email, type, title, message)
       VALUES (NULL, 'admin', ?, 'Message', ?, ?)`,
      [email, `Message from ${name}${phone ? ` (${phone})` : ""}`, message.slice(0, 500)]
    );

    sendEmail({
      to: ADMIN_EMAIL,
      subject: `Website message from ${name}`,
      title: `New message from ${name}`,
      message,
      details: [["Name", name], ["Email", email], ["Mobile", phone ? `+91 ${phone}` : null]],
      replyTo: email, // pressing "Reply" in Gmail answers the customer directly
      recipient: "admin",
      buttons: [{ label: `Reply to ${name}`, url: `mailto:${email}` }],
    });
    sendEmail({
      to: email,
      subject: "We received your message – DhumalDeco",
      title: "Thanks for getting in touch!",
      message: `Hi ${String(name).split(" ")[0]}, Dhumal Decorator has received your message and will reply to this email address soon.`,
      recipient: req.auth?.role === "customer" ? "customer" : "visitor",
      buttons: [{ label: "Visit DhumalDeco", url: String(process.env.SITE_URL || "http://localhost:5000").replace(/\/$/, "") }],
      details: [["Your message", message]],
    });

    res.json({ message: "Message sent", email });
  } catch (err) {
    console.error("❌ Contact form failed:", err);
    res.status(500).json({ message: "Could not send your message. Please try again." });
  }
});

export default router;
