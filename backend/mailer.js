import nodemailer from "nodemailer";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { BUSINESS, prettyPhone, whatsappLink } from "../src/data/site.js";

// Email settings come from backend/.env
//   EMAIL_USER  = the Gmail address that sends the emails
//   EMAIL_PASS  = a Gmail "App Password" (not the normal Gmail password)
//   ADMIN_EMAIL = where the decorator (admin) receives alerts
//   EMAIL_MODE  = "console" to print emails in the terminal instead of sending (for offline demos)
// Going live with a business domain? Use an email service (Brevo, Resend, SendGrid, Amazon SES…):
//   EMAIL_HOST / EMAIL_PORT = the service's SMTP server (empty = Gmail)
//   EMAIL_FROM              = sender address, e.g. bookings@dhumaldeco.com (empty = EMAIL_USER)
// Customers who press "Reply" reach Dhumal Decorator (ADMIN_EMAIL).
const { EMAIL_MODE, EMAIL_HOST, EMAIL_PORT, EMAIL_FROM } = process.env;
// Forgive common copy-paste mistakes: spaces inside the App Password ("abcd efgh ijkl mnop"), quotes, extra spaces
const clean = (v) => String(v || "").trim().replace(/^["']|["']$/g, "").trim();
const EMAIL_USER = clean(process.env.EMAIL_USER);
const EMAIL_PASS = clean(process.env.EMAIL_PASS).replace(/\s+/g, "");

export const ADMIN_EMAIL = process.env.ADMIN_EMAIL || EMAIL_USER;

const consoleMode = EMAIL_MODE === "console";
const configured = consoleMode || (EMAIL_USER && EMAIL_PASS);

const transporter = consoleMode
  ? nodemailer.createTransport({ jsonTransport: true })
  : configured
  ? EMAIL_HOST
    ? nodemailer.createTransport({
        host: EMAIL_HOST,
        port: Number(EMAIL_PORT) || 587,
        secure: Number(EMAIL_PORT) === 465,
        auth: { user: EMAIL_USER, pass: EMAIL_PASS },
      })
    : nodemailer.createTransport({
        service: "gmail",
        auth: { user: EMAIL_USER, pass: EMAIL_PASS },
      })
  : null;

if (!configured) {
  console.warn("⚠️  Email not configured — set EMAIL_USER and EMAIL_PASS in backend/.env");
} else if (consoleMode) {
  console.warn("📧 EMAIL_MODE=console — emails are only PRINTED here, not sent. Remove it from backend/.env to send real emails.");
} else {
  // Check the Gmail login once at startup so a wrong App Password shows up immediately
  transporter
    .verify()
    .then(() => console.log(`✅ Email connected — emails will be sent from ${EMAIL_FROM || EMAIL_USER}`))
    .catch((err) =>
      console.error(
        `Gmail login failed (${err.message}).\n` +
          `   Trying to log in as: "${EMAIL_USER}"\n` +
          `   App Password length: ${EMAIL_PASS.length} letters (must be exactly 16)\n` +
          `   → The App Password must be created while logged into THIS same Gmail.`
      )
    );
}

const escapeHtml = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---------- How every email looks (like a real business's emails) ----------
const LOGO_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), "email-logo.png");
const HAS_LOGO = fs.existsSync(LOGO_FILE);
const SITE = () => String(process.env.SITE_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/$/, "");

// "2027-02-10" anywhere in a text → "Wed, 10 Feb 2027" (dates are saved as YYYY-MM-DD)
export const prettyDates = (text) =>
  String(text ?? "").replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (m, y, mo, d) => {
    const date = new Date(Number(y), Number(mo) - 1, Number(d));
    if (Number.isNaN(date.getTime())) return m;
    const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${DAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  });

// recipient: "customer" (default) or "admin" · code: shown big (verification / reset codes)
export const buildEmail = ({ title, message, details = [], buttons = [], code = null, recipient = "customer", preheader = "" }) => {
  // Every customer email has a button back to the website (like real booking sites)
  const allButtons = buttons.length
    ? buttons
    : code
    ? []
    : recipient === "admin"
    ? [{ label: "Open admin panel", url: `${SITE()}/admin` }]
    : [{ label: "View my bookings", url: `${SITE()}/payments` }];

  const btns = allButtons
    .map(
      (b) =>
        `<a href="${escapeHtml(b.url)}" style="display:inline-block;margin:4px 8px 4px 0;padding:13px 26px;border-radius:999px;background:${
          b.color || "#5E2E4A"
        };color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px">${escapeHtml(b.label)}</a>`
    )
    .join("");

  const rows = details
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(
      ([k, v]) => `
        <tr>
          <td style="padding:10px 0;color:#8a7d84;border-bottom:1px solid #f1e9ed;width:42%;vertical-align:top">${escapeHtml(k)}</td>
          <td style="padding:10px 0;color:#2A1F24;border-bottom:1px solid #f1e9ed;font-weight:600;text-align:right">${escapeHtml(v)}</td>
        </tr>`
    )
    .join("");

  const codeBox = code
    ? `<div style="margin:6px 0 20px;text-align:center">
         <div style="display:inline-block;background:#FAF6F0;border:1px dashed #C9A24A;border-radius:14px;padding:14px 26px;font-size:32px;letter-spacing:10px;font-weight:bold;color:#5E2E4A;font-family:'Courier New',monospace">${escapeHtml(code)}</div>
       </div>`
    : "";

  const why =
    recipient === "visitor"
      ? "You're receiving this email because you sent us a message on our website."
      : "You're receiving this email because you have an account on DhumalDeco.";
  const footer =
    recipient === "admin"
      ? `Sent to Dhumal Decorator by your website.`
      : `Questions? Just reply to this email, call <a href="tel:+91${BUSINESS.phone}" style="color:#5E2E4A">${prettyPhone(BUSINESS.phone)}</a>
         or <a href="${whatsappLink()}" style="color:#5E2E4A">chat on WhatsApp</a>.<br/>
         ${why}`;

  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background:#F4EEE8">
  <!-- inbox preview text -->
  <div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(preheader || String(message).slice(0, 120))}</div>
  <div style="background:#F4EEE8;padding:28px 12px;font-family:Arial,Helvetica,sans-serif">
    <div style="max-width:580px;margin:0 auto">
      <div style="text-align:center;padding:0 0 18px">
        <a href="${SITE()}" style="text-decoration:none;display:inline-block">
          ${HAS_LOGO ? `<img src="cid:dhumaldeco-logo" width="56" height="56" alt="" style="display:block;margin:0 auto 8px;border-radius:50%">` : ""}
          <span style="font-family:Georgia,'Times New Roman',serif;font-size:24px;color:#5E2E4A;font-weight:bold">Dhumal<span style="color:#A67C2E">Deco</span></span>
        </a>
        <div style="font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#8a7d84;margin-top:4px">Event Decoration · Goa</div>
      </div>

      <div style="background:#ffffff;border-radius:18px;overflow:hidden;box-shadow:0 4px 20px rgba(94,46,74,.06)">
        <div style="height:5px;background:#5E2E4A;background:linear-gradient(90deg,#5E2E4A,#C9A24A)"></div>
        <div style="padding:30px 30px 26px">
          <h1 style="margin:0 0 12px;color:#2A1F24;font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:normal">${escapeHtml(title)}</h1>
          <p style="margin:0 0 20px;color:#4a3d44;font-size:15px;line-height:1.6">${escapeHtml(message)}</p>
          ${codeBox}
          ${btns ? `<div style="margin:0 0 22px">${btns}</div>` : ""}
          ${rows ? `<table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px">${rows}</table>` : ""}
        </div>
      </div>

      <div style="text-align:center;color:#8a7d84;font-size:12px;line-height:1.7;padding:20px 10px 0">
        ${footer}<br/>
        <b style="color:#5E2E4A">${escapeHtml(BUSINESS.legalName)}</b> · ${escapeHtml(BUSINESS.address)} ·
        <a href="${SITE()}" style="color:#8a7d84">${escapeHtml(SITE().replace(/^https?:\/\//, ""))}</a>
      </div>
    </div>
  </div>
</body></html>`;
};

// Send an email. Never throws — a failed email must not break a booking or payment.
export const sendEmail = async ({ to, subject, title, message, details, buttons = [], replyTo, code = null, recipient }) => {
  if (!transporter || !to) return;
  // Friendly dates everywhere ("2027-02-10" → "Wed, 10 Feb 2027")
  subject = prettyDates(subject);
  title = prettyDates(title);
  message = prettyDates(message);
  details = (details || []).map(([k, v]) => [k, typeof v === "string" ? prettyDates(v) : v]);
  recipient = recipient || (ADMIN_EMAIL && to === ADMIN_EMAIL ? "admin" : "customer");

  try {
    await transporter.sendMail({
      from: `"DhumalDeco" <${EMAIL_FROM || EMAIL_USER || "no-reply@dhumaldeco.local"}>`,
      replyTo: replyTo || ADMIN_EMAIL || undefined,
      to,
      subject,
      text: `${title}\n\n${message}\n\n${(details || [])
        .filter(([, v]) => v !== undefined && v !== null && v !== "")
        .map(([k, v]) => `${k}: ${v}`)
        .join("\n")}${buttons.map((b) => `\n\n${b.label}: ${b.url}`).join("")}\n\n— ${BUSINESS.legalName}, ${BUSINESS.address} · ${prettyPhone(BUSINESS.phone)}`,
      html: buildEmail({ title, message, details, buttons, code, recipient }),
      attachments: HAS_LOGO ? [{ filename: "logo.png", path: LOGO_FILE, cid: "dhumaldeco-logo" }] : [],
    });

    if (consoleMode) {
      console.log(`📧 [console] To: ${to} | ${subject} | ${message}`);
    } else {
      console.log(`📧 Email sent to ${to}: ${subject}`);
    }
  } catch (err) {
    console.error(`❌ Email to ${to} failed:`, err.message);
  }
};
