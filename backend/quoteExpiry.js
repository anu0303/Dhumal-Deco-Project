import { q, notify, getBooking, rupees, getAmount } from "./notificationService.js";
import { logEvent } from "./historyService.js";
import { QUOTE_REPLY_DAYS } from "../src/data/paymentRules.js";

// ⏳ Custom theme requests can't block a date forever.
//   • waiting for Dhumal Decorator's quote, or for the customer's answer to the quote
//   • after (QUOTE_REPLY_DAYS - 2) days → a reminder email ("expires in 2 days")
//   • after QUOTE_REPLY_DAYS days (or once the event date arrives) → the request expires and the date is free again
// Runs every hour from server.js.

const WARN_AFTER_DAYS = Math.max(1, QUOTE_REPLY_DAYS - 2);
const WAITING = "quoteStatus IN ('Requested', 'Quoted') AND COALESCE(status, 'Active') <> 'Cancelled'";
const SINCE = "COALESCE(quoteWaitingSince, created_at)";

const replyByText = (b) => {
  const since = new Date(b.quoteWaitingSince || b.created_at);
  return new Date(since.getTime() + QUOTE_REPLY_DAYS * 86400000).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
};

const siteUrl = () => String(process.env.SITE_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/$/, "");

export const expireQuotes = async () => {
  try {
    // 1) Reminders — once per waiting period
    const toWarn = await q(
      `SELECT * FROM bookings WHERE ${WAITING} AND expiryWarned = 0
         AND ${SINCE} < NOW() - INTERVAL ${WARN_AFTER_DAYS} DAY
         AND ${SINCE} >= NOW() - INTERVAL ${QUOTE_REPLY_DAYS} DAY`
    );
    for (const b of toWarn) {
      await q("UPDATE bookings SET expiryWarned = 1 WHERE id = ?", [b.id]);
      if (b.quoteStatus === "Requested") {
        await notify({
          booking: b,
          recipient: "admin",
          type: "Quote",
          title: "Custom request waiting for your quote",
          subject: `Reply by ${replyByText(b)}: ${b.name}'s custom ${b.eventType} request`,
          message: `${b.name} is still waiting for your quote. Send a quote or decline it by ${replyByText(b)} — after that the request expires and the date is released.`,
          buttons: [{ label: "Open Custom Requests", url: `${siteUrl()}/admin/custom` }],
        });
      } else {
        await notify({
          booking: b,
          recipient: "customer",
          type: "Quote",
          title: "Your quote is waiting for your answer",
          subject: `Reminder: your ${b.eventType} quote expires on ${replyByText(b)}`,
          message: `Dhumal Decorator quoted ${rupees(getAmount(b.package))} for your custom ${b.eventType} theme. Please accept it, ask for changes or decline it by ${replyByText(b)}. After that the quote expires and your date is released.`,
          buttons: [{ label: "Answer the quote", url: `${siteUrl()}/payments` }],
        });
      }
    }

    // 2) Expire — no answer in time, or the event date has arrived
    const toExpire = await q(
      `SELECT * FROM bookings WHERE ${WAITING}
         AND (${SINCE} < NOW() - INTERVAL ${QUOTE_REPLY_DAYS} DAY OR date <= DATE_FORMAT(CURDATE(), '%Y-%m-%d'))`
    );
    for (const b of toExpire) {
      const wasQuoted = b.quoteStatus === "Quoted";
      const reason = wasQuoted ? "Quote not answered in time" : "No quote sent in time";
      await q("UPDATE bookings SET quoteStatus = 'Declined', cancelledBy = 'system', cancelReason = ? WHERE id = ?", [reason, b.id]);
      logEvent(b.id, "Request expired", "system", `${reason} — the date is free again`);
      const updated = await getBooking(b.id);

      await notify({
        booking: updated,
        recipient: "customer",
        type: "Quote",
        title: "Your custom theme request has expired",
        subject: `Request expired – custom ${b.eventType} theme`,
        message: wasQuoted
          ? `The quote of ${rupees(getAmount(b.package))} for your custom ${b.eventType} theme wasn't answered in time, so it has expired and the date has been released. If you'd still like it, send a new request or call us.`
          : `We're sorry — Dhumal Decorator couldn't send a quote for your custom ${b.eventType} theme in time, so the request has expired and the date has been released. Please call or WhatsApp us, or send the request again.`,
        buttons: [{ label: "Browse packages", url: `${siteUrl()}/packages` }],
      });
      await notify({
        booking: updated,
        recipient: "admin",
        type: "Quote",
        title: "Custom request expired",
        subject: `Expired: ${b.name}'s custom ${b.eventType} request`,
        message: wasQuoted
          ? `${b.name} didn't answer your quote in time, so the request expired and the date is free again.`
          : `You didn't send a quote for ${b.name}'s custom ${b.eventType} theme in time, so the request expired and the date is free again. The customer has been told.`,
      });
    }
    if (toWarn.length || toExpire.length) console.log(`⏳ Custom requests: ${toWarn.length} reminder(s), ${toExpire.length} expired`);
  } catch (err) {
    console.error("❌ Custom request expiry check failed:", err.message);
  }
};
