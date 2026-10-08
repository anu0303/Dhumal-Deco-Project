// ✅ Payment rules shared by the website and the backend (client's requirement):
//   • UPI  → up to ₹1,00,000: customer chooses FULL payment or 50% advance
//            above ₹1,00,000: 50% advance when booking, remaining 50% after the event (from the (last) event day onwards)
//   • Cash → nothing to pay online; Dhumal Decorator marks it paid in the admin panel
// UPI allows at most ₹1,00,000 per transaction. Bigger amounts (e.g. a full wedding package)
// are paid in parts of up to ₹1,00,000 each — like real websites do.

export const UPI_LIMIT = 100000; // ₹ per UPI transaction
export const ADVANCE_PERCENT = 50; // paid while booking

export const advanceAmount = (total) => Math.ceil((total * ADVANCE_PERCENT) / 100);

// "Haldi + Reception - ₹1,25,000" -> 125000
export const amountFromLabel = (label) => {
  const match = String(label || "").match(/₹([\d,]+)/);
  return match ? parseInt(match[1].replace(/,/g, "")) : 0;
};

// How many UPI payments an amount needs (₹1,85,000 -> 2)
export const upiPartsFor = (amount) => Math.max(1, Math.ceil(amount / UPI_LIMIT));

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// Balance can be paid on the (last) event day or later
export const balanceUnlocked = (eventDate, today = todayISO()) => !!eventDate && today >= eventDate;

// What the customer can pay online right now.
// booking needs: total, paid, method ("UPI" | "Cash"), eventDate ("YYYY-MM-DD", last function), quoteStatus (custom themes)
// returns [{ type: "advance" | "balance", amount, part, parts, label, note }]
export const paymentOptions = ({ total, paid = 0, method, eventDate, quoteStatus, status, today }) => {
  const due = Math.max(0, total - paid);
  if (status === "Cancelled" || method === "Cash" || due <= 0 || total <= 0) return [];
  if (quoteStatus && quoteStatus !== "Accepted") return []; // custom theme: pay only after accepting the quote

  const adv = advanceAmount(total);

  // Up to ₹1,00,000 → the customer chooses: pay everything now, or 50% now + 50% after the event
  if (paid === 0 && total <= UPI_LIMIT) {
    return [
      {
        type: "full",
        amount: total,
        part: 1,
        parts: 1,
        label: "Pay full amount",
        note: "Pay everything now — nothing to pay after the event.",
      },
      {
        type: "advance",
        amount: adv,
        part: 1,
        parts: 1,
        label: `Pay ${ADVANCE_PERCENT}% advance`,
        note: `Pay ₹${(total - adv).toLocaleString("en-IN")} after the event.`,
      },
    ];
  }

  // Advance (in parts of up to ₹1,00,000 when it is bigger than the UPI limit)
  if (paid < adv) {
    const amount = Math.min(adv - paid, UPI_LIMIT);
    const parts = upiPartsFor(adv);
    const part = Math.floor(paid / UPI_LIMIT) + 1;
    const left = adv - paid - amount;
    return [
      {
        type: "advance",
        amount,
        part,
        parts,
        label: parts > 1 ? `Pay advance (part ${part} of ${parts})` : `Pay ${ADVANCE_PERCENT}% advance`,
        note:
          left > 0
            ? `UPI allows ₹${UPI_LIMIT.toLocaleString("en-IN")} per payment, so the ${ADVANCE_PERCENT}% advance is paid in ${parts} parts. After this, ₹${left.toLocaleString("en-IN")} more confirms your booking.`
            : `Confirms your booking. Remaining ₹${(total - adv).toLocaleString("en-IN")} is paid after the event.`,
      },
    ];
  }

  if (balanceUnlocked(eventDate, today)) {
    const balance = total - adv;
    const amount = Math.min(due, UPI_LIMIT);
    const parts = upiPartsFor(balance);
    const part = Math.floor((paid - adv) / UPI_LIMIT) + 1;
    return [
      {
        type: "balance",
        amount,
        part,
        parts,
        label: parts > 1 ? `Pay balance (part ${part} of ${parts})` : "Pay remaining balance",
        note: due > amount ? `₹${(due - amount).toLocaleString("en-IN")} more after this payment` : "Completes your payment",
      },
    ];
  }

  return []; // advance paid, event not over yet
};

// ⏳ Custom theme requests wait at most this many days for an answer (from Dhumal Decorator, or from the customer
// once the quote is sent). After that the request expires and the date is free again.
export const QUOTE_REPLY_DAYS = 5;
export const quoteReplyBy = (b) => {
  const since = new Date(b.quoteWaitingSince || b.created_at);
  if (isNaN(since)) return null;
  return new Date(since.getTime() + QUOTE_REPLY_DAYS * 86400000);
};
export const isExpired = (b) => b.quoteStatus === "Declined" && b.cancelledBy === "system";

export const statusLabel = (b) => {
  if (b.status === "Cancelled") return "Cancelled";
  if (b.quoteStatus === "Requested") return b.customerNote ? "Changes Requested" : "Awaiting Quote";
  if (b.quoteStatus === "Quoted") return "Quote Ready";
  if (b.quoteStatus === "Declined") return b.cancelledBy === "system" ? "Request Expired" : b.cancelledBy === "admin" ? "Request Declined" : "Quote Declined";
  if (Number(b.pendingAmount) > 0) return "Payment received"; // UPI QR paid, decorator is checking
  if (b.paymentStatus === "Paid") return "Paid";
  if (b.paymentStatus === "Partial") {
    const paid = Number(b.paidAmount || 0);
    return b.paymentMethod !== "Cash" && paid < advanceAmount(amountFromLabel(b.package)) ? "Advance Part Paid" : "Advance Paid";
  }
  if (b.paymentMethod === "Cash") return "Pay at Venue";
  return "Payment Pending";
};

// Last function date of a booking (weddings can have several functions on different days)
const lastDate = (b) => {
  try {
    const parts = typeof b.parts === "string" ? JSON.parse(b.parts) : b.parts;
    if (Array.isArray(parts) && parts.length) return parts.map((p) => p.date).sort().at(-1);
  } catch {
    /* not a multi-function booking */
  }
  return b.date;
};

// Same inputs from a booking row (database / API)
export const optionsForBooking = (b, total = amountFromLabel(b.package)) =>
  paymentOptions({
    total,
    paid: Number(b.paidAmount || 0),
    method: b.paymentMethod,
    eventDate: lastDate(b),
    quoteStatus: b.quoteStatus,
    status: b.status,
  });
