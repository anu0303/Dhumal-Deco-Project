import express from "express";
import bcrypt from "bcryptjs";
import db from "../db.js";
import { sendEmail } from "../mailer.js";
import { createToken, requireCustomer, adminLogin, isAdminEmail } from "../auth.js";

const router = express.Router();

// ---------- Validation rules (same rules as the Signup / Login pages) ----------
const NAME_RE = /^[A-Za-z][A-Za-z .'-]{1,49}$/;           // letters, 2–50 chars
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;        // something@domain.tld
const PHONE_RE = /^[6-9]\d{9}$/;                           // Indian mobile number
const PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^_-]).{8,64}$/;

const clean = (s) => String(s || "").trim();

// Never send the password back to the browser
const safeUser = (u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone || "" });

// ---------- Too many wrong passwords → lock for 15 minutes ----------
const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const failedLogins = new Map(); // email -> { count, lockedUntil }

const isLocked = (email) => {
  const entry = failedLogins.get(email);
  if (entry?.lockedUntil && entry.lockedUntil > Date.now()) {
    return Math.ceil((entry.lockedUntil - Date.now()) / 60000);
  }
  return 0;
};

const recordFailure = (email) => {
  const entry = failedLogins.get(email) || { count: 0 };
  entry.count += 1;
  if (entry.count >= MAX_ATTEMPTS) {
    entry.lockedUntil = Date.now() + LOCK_MINUTES * 60000;
    entry.count = 0;
  }
  failedLogins.set(email, entry);
  return entry.lockedUntil && entry.lockedUntil > Date.now() ? 0 : MAX_ATTEMPTS - entry.count;
};

// ---------- EMAIL VERIFICATION: 6-digit code, so a mistyped email can't be used ----------
const qq = (sql, params = []) =>
  new Promise((resolve, reject) => db.query(sql, params, (err, r) => (err ? reject(err) : resolve(r))));
const VERIFY_MINUTES = 15;
const CODE_ATTEMPTS_VERIFY = 5;
let verifyTableReady = false;
const ensureVerifyTable = async () => {
  if (verifyTableReady) return;
  await qq(`CREATE TABLE IF NOT EXISTS email_verifications (
    email VARCHAR(255) PRIMARY KEY,
    code_hash VARCHAR(100) NOT NULL,
    expires_at DATETIME NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);
  verifyTableReady = true;
};

// Email a fresh code (at most one per minute). Returns false if one was sent less than a minute ago.
const sendVerifyCode = async (email, name) => {
  await ensureVerifyTable();
  const [recent] = await qq("SELECT email FROM email_verifications WHERE email = ? AND created_at > NOW() - INTERVAL 1 MINUTE", [email]);
  if (recent) return false;
  const code = String(Math.floor(100000 + Math.random() * 900000));
  await qq("DELETE FROM email_verifications WHERE email = ?", [email]);
  await qq("INSERT INTO email_verifications (email, code_hash, expires_at) VALUES (?, ?, NOW() + INTERVAL ? MINUTE)", [
    email,
    await bcrypt.hash(code, 10),
    VERIFY_MINUTES,
  ]);
  sendEmail({
    to: email,
    subject: `${code} is your DhumalDeco verification code`,
    title: "Confirm your email",
    message: `Hi ${String(name).split(" ")[0]}, welcome to DhumalDeco! Enter this code on the website to confirm your email. It is valid for ${VERIFY_MINUTES} minutes. If you didn't sign up, you can ignore this email.`,
    code,
  });
  return true;
};

// ---------- SIGNUP ----------
router.post("/signup", async (req, res) => {
  const name = clean(req.body.name).replace(/\s+/g, " ");
  const email = clean(req.body.email).toLowerCase();
  const phone = clean(req.body.phone);
  const password = String(req.body.password || "");

  const errors = {};
  if (!NAME_RE.test(name)) errors.name = "Enter your full name (letters only)";
  if (!EMAIL_RE.test(email)) errors.email = "Enter a valid email address";
  if (!PHONE_RE.test(phone)) errors.phone = "Enter a valid 10-digit mobile number";
  if (!PASSWORD_RE.test(password)) {
    errors.password = "Password must be 8+ characters with upper, lower, number and symbol";
  }
  if (Object.keys(errors).length) {
    return res.status(400).json({ message: "Please fix the highlighted fields", errors });
  }

  // Accounts that never confirmed their email (e.g. a typo) don't block the email / phone number
  try {
    await qq("DELETE FROM users WHERE emailVerified = 0 AND (email = ? OR phone = ?)", [email, phone]);
  } catch {
    /* column not added yet on a very old database — ignore */
  }

  db.query("SELECT id, email, phone FROM users WHERE email = ? OR phone = ?", [email, phone], async (err, rows) => {
    if (err) return res.status(500).json({ message: "Signup failed. Please try again." });

    if (rows.some((r) => r.email === email)) {
      return res.status(409).json({
        message: "An account with this email already exists",
        errors: { email: "This email is already registered. Please log in." },
      });
    }
    if (rows.some((r) => r.phone === phone)) {
      return res.status(409).json({
        message: "This mobile number is already registered",
        errors: { phone: "This mobile number is already registered" },
      });
    }

    try {
      // ✅ Store only a bcrypt hash — never the real password
      const hash = await bcrypt.hash(password, 10);

      db.query(
        "INSERT INTO users (name, email, phone, password, emailVerified) VALUES (?, ?, ?, ?, 0)",
        [name, email, phone, hash],
        async (err2) => {
          if (err2) return res.status(500).json({ message: "Signup failed. Please try again." });
          // 📧 The account works only after the 6-digit code from the email is entered
          await sendVerifyCode(email, name).catch((e) => console.error("❌ Verification code not sent:", e.message));
          res.json({
            message: `We've sent a 6-digit code to ${email}. Enter it to finish signing up.`,
            needsVerification: true,
            email,
          });
        }
      );
    } catch {
      res.status(500).json({ message: "Signup failed. Please try again." });
    }
  });
});

// ---------- LOGIN ----------
router.post("/login", (req, res) => {
  const email = clean(req.body.email).toLowerCase();
  // One login page for everyone (like real websites): the admin's email opens the admin panel
  if (isAdminEmail(email)) return adminLogin(req, res);
  const password = String(req.body.password || "");

  if (!EMAIL_RE.test(email) || !password) {
    return res.status(400).json({ message: "Enter a valid email and password" });
  }

  const minutes = isLocked(email);
  if (minutes) {
    return res.status(429).json({
      message: `Too many wrong attempts. Try again in ${minutes} minute${minutes > 1 ? "s" : ""}.`,
    });
  }

  db.query("SELECT * FROM users WHERE email = ?", [email], async (err, rows) => {
    if (err) return res.status(500).json({ message: "Login failed. Please try again." });

    const user = rows[0];
    let ok = false;

    if (user) {
      if (String(user.password).startsWith("$2")) {
        ok = await bcrypt.compare(password, user.password);
      } else if (user.password === password) {
        // Old account from before hashing: accept once and upgrade to a hash
        ok = true;
        const hash = await bcrypt.hash(password, 10);
        db.query("UPDATE users SET password = ? WHERE id = ?", [hash, user.id], () => {});
      }
    }

    if (!ok) {
      const left = recordFailure(email);
      // Same message whether the email exists or not (don't reveal registered emails)
      return res.status(401).json({
        message:
          left > 0
            ? `Incorrect email or password. ${left} attempt${left > 1 ? "s" : ""} left.`
            : `Too many wrong attempts. Try again in ${LOCK_MINUTES} minutes.`,
      });
    }

    failedLogins.delete(email);
    if (Number(user.emailVerified) === 0) {
      await sendVerifyCode(email, user.name).catch(() => {});
      return res.status(403).json({
        message: "Please confirm your email first — we've sent a 6-digit code to it.",
        needsVerification: true,
        email,
      });
    }
    res.json({ message: "Login successful", role: "customer", user: safeUser(user), token: createToken({ role: "customer", email, id: user.id }) });
  });
});

// ---------- CONFIRM EMAIL (code from the signup email) → logged in ----------
router.post("/verify-email", async (req, res) => {
  const email = clean(req.body.email).toLowerCase();
  const code = clean(req.body.code);
  if (!EMAIL_RE.test(email) || !/^\d{6}$/.test(code)) return res.status(400).json({ message: "Enter the 6-digit code from the email" });
  try {
    await ensureVerifyTable();
    const [user] = await qq("SELECT * FROM users WHERE email = ?", [email]);
    if (!user) return res.status(400).json({ message: "Please sign up again" });
    if (Number(user.emailVerified) === 1) return res.status(400).json({ message: "This email is already confirmed. Please log in." });

    const [row] = await qq("SELECT *, expires_at < NOW() AS expired FROM email_verifications WHERE email = ?", [email]);
    if (!row || Number(row.expired)) return res.status(400).json({ message: "This code has expired. Press “Send a new code”." });
    if (row.attempts >= CODE_ATTEMPTS_VERIFY) return res.status(429).json({ message: "Too many wrong codes. Press “Send a new code”." });
    if (!(await bcrypt.compare(code, row.code_hash))) {
      await qq("UPDATE email_verifications SET attempts = attempts + 1 WHERE email = ?", [email]);
      const left = CODE_ATTEMPTS_VERIFY - row.attempts - 1;
      return res.status(400).json({ message: left > 0 ? `Wrong code. ${left} attempt${left > 1 ? "s" : ""} left.` : "Too many wrong codes. Press “Send a new code”." });
    }

    await qq("UPDATE users SET emailVerified = 1 WHERE id = ?", [user.id]);
    await qq("DELETE FROM email_verifications WHERE email = ?", [email]);

    // 📧 Welcome email now that we know the address is right
    sendEmail({
      to: email,
      subject: "Welcome to DhumalDeco",
      title: `Welcome, ${String(user.name).split(" ")[0]}!`,
      message:
        "Your email is confirmed and your DhumalDeco account is ready. You can now browse decoration designs and book your event. Booking confirmations, quotes, payment receipts and event reminders will be sent to this email.",
      details: [
        ["Name", user.name],
        ["Email", email],
        ["Mobile", user.phone ? `+91 ${user.phone}` : null],
      ],
    });
    res.json({
      message: "Email confirmed",
      role: "customer",
      user: safeUser(user),
      token: createToken({ role: "customer", email, id: user.id }),
    });
  } catch (err) {
    console.error("❌ Verify email error:", err);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
});

router.post("/resend-code", async (req, res) => {
  const email = clean(req.body.email).toLowerCase();
  if (!EMAIL_RE.test(email)) return res.status(400).json({ message: "Enter a valid email" });
  try {
    const [user] = await qq("SELECT name, emailVerified FROM users WHERE email = ?", [email]);
    if (!user || Number(user.emailVerified) === 1) return res.json({ message: "If this email is waiting for confirmation, a new code is on its way." });
    const sent = await sendVerifyCode(email, user.name);
    if (!sent) return res.status(429).json({ message: "Please wait a minute before asking for another code." });
    res.json({ message: `A new code has been sent to ${email}.` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
});

// ---------- UPDATE PROFILE (name + phone; email is the login ID so it stays fixed) ----------
router.put("/profile", requireCustomer, (req, res) => {
  const email = req.auth.email; // from the login token, not from the form
  const name = clean(req.body.name).replace(/\s+/g, " ");
  const phone = clean(req.body.phone);

  if (!email || !NAME_RE.test(name) || !PHONE_RE.test(phone)) {
    return res.status(400).json({ message: "Please enter a valid name and 10-digit mobile number" });
  }

  db.query("SELECT id FROM users WHERE phone = ? AND email <> ?", [phone, email], (errP, taken) => {
    if (errP) return res.status(500).json({ message: "Update failed" });
    if (taken.length) return res.status(409).json({ message: "This mobile number is used by another account" });

    db.query("UPDATE users SET name = ?, phone = ? WHERE email = ?", [name, phone, email], (err) => {
      if (err) return res.status(500).json({ message: "Update failed" });

      db.query("SELECT * FROM users WHERE email = ?", [email], (err2, rows) => {
        if (err2 || rows.length === 0) return res.status(404).json({ message: "User not found" });
        res.json({ message: "Profile updated", user: safeUser(rows[0]) });
      });
    });
  });
});

// ---------- ADMIN LOGIN (email + password are checked on the server, from backend/.env) ----------
router.post("/admin-login", adminLogin);

// ---------- FORGOT PASSWORD: 6-digit code by email (like real websites) ----------
const CODE_MINUTES = 10;
const CODE_ATTEMPTS = 5;
const q = (sql, params = []) =>
  new Promise((resolve, reject) => db.query(sql, params, (err, r) => (err ? reject(err) : resolve(r))));

let resetTableReady = false;
const ensureResetTable = async () => {
  if (resetTableReady) return;
  await q(`CREATE TABLE IF NOT EXISTS password_resets (
    email VARCHAR(255) PRIMARY KEY,
    code_hash VARCHAR(100) NOT NULL,
    expires_at DATETIME NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);
  resetTableReady = true;
};

// Step 1: email → code (same answer whether or not the email exists, so nobody can check who is registered)
router.post("/forgot-password", async (req, res) => {
  const email = clean(req.body.email).toLowerCase();
  const reply = () => res.json({ message: "If this email is registered, we've sent a 6-digit code to it." });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ message: "Enter a valid email" });

  try {
    await ensureResetTable();
    const [user] = await q("SELECT id, name FROM users WHERE email = ?", [email]);
    if (!user) return reply();

    // One code per minute at most
    const [recent] = await q("SELECT created_at FROM password_resets WHERE email = ? AND created_at > NOW() - INTERVAL 1 MINUTE", [email]);
    if (recent) return reply();

    const code = String(Math.floor(100000 + Math.random() * 900000));
    await q("DELETE FROM password_resets WHERE email = ?", [email]);
    await q("INSERT INTO password_resets (email, code_hash, expires_at) VALUES (?, ?, NOW() + INTERVAL ? MINUTE)", [
      email,
      await bcrypt.hash(code, 10),
      CODE_MINUTES,
    ]);

    sendEmail({
      to: email,
      subject: `${code} is your DhumalDeco password reset code`,
      title: "Reset your password",
      message: `Hi ${String(user.name).split(" ")[0]}, use this code to reset your DhumalDeco password. It is valid for ${CODE_MINUTES} minutes. If you didn't ask for this, you can ignore this email — your password won't change.`,
      code,
    });
    reply();
  } catch (err) {
    console.error("❌ Forgot password error:", err);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
});

// Step 2: code + new password
router.post("/reset-password", async (req, res) => {
  const email = clean(req.body.email).toLowerCase();
  const code = clean(req.body.code);
  const password = String(req.body.password || "");

  if (!PASSWORD_RE.test(password)) {
    return res.status(400).json({ message: "Password must have 8+ characters with upper & lower case letters, a number and a symbol" });
  }

  try {
    await ensureResetTable();
    const [row] = await q("SELECT *, expires_at < NOW() AS expired FROM password_resets WHERE email = ?", [email]);
    if (!row || row.expired) return res.status(400).json({ message: "This code has expired. Please ask for a new one." });
    if (row.attempts >= CODE_ATTEMPTS) {
      return res.status(429).json({ message: "Too many wrong codes. Please ask for a new one." });
    }
    if (!(await bcrypt.compare(code, row.code_hash))) {
      await q("UPDATE password_resets SET attempts = attempts + 1 WHERE email = ?", [email]);
      const left = CODE_ATTEMPTS - row.attempts - 1;
      return res.status(400).json({ message: left > 0 ? `Wrong code. ${left} attempt${left > 1 ? "s" : ""} left.` : "Too many wrong codes. Please ask for a new one." });
    }

    await q("UPDATE users SET password = ? WHERE email = ?", [await bcrypt.hash(password, 10), email]);
    await q("DELETE FROM password_resets WHERE email = ?", [email]);
    failedLogins.delete(email); // unlock the account

    sendEmail({
      to: email,
      subject: "Your DhumalDeco password was changed",
      title: "Password changed",
      message: `Your DhumalDeco password was just changed. If this wasn't you, reset it again straight away from the login page and reply to this email.`,
      buttons: [{ label: "Log in", url: `${String(process.env.SITE_URL || "http://localhost:5000").replace(/\/$/, "")}/login` }],
    });
    res.json({ message: "Password changed. You can log in now." });
  } catch (err) {
    console.error("❌ Reset password error:", err);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
});

export default router;
