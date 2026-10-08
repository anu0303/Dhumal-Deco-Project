import { notify, getBooking, getAmount, rupees, q } from "./notificationService.js";
import { logEvent } from "./historyService.js";
import { advanceAmount } from "../src/data/paymentRules.js";

// ✅ One payment is confirmed (UPI QR confirmed by the decorator, or Razorpay verified):
//   1. payment row → Paid
//   2. booking total paid → Partial (advance) or Paid (complete)
//   3. receipt email to the customer + alert to the decorator
// pay = row from the payments table. ref = { transactionId, upiId, utr }
export const completePayment = async (pay, { transactionId = null, upiId = null, utr = null, actor = "customer", how = null } = {}) => {
  await q(
    `UPDATE payments SET status = 'Paid', razorpay_payment_id = COALESCE(?, razorpay_payment_id),
       upi_id = COALESCE(?, upi_id), utr = COALESCE(?, utr), paid_at = NOW() WHERE id = ?`,
    [transactionId, upiId, utr, pay.id]
  );

  const booking = await getBooking(pay.booking_id);
  const total = getAmount(booking.package);
  const [{ paid }] = await q(
    "SELECT COALESCE(SUM(amount), 0) AS paid FROM payments WHERE booking_id = ? AND status = 'Paid'",
    [booking.id]
  );
  const paidAmount = Number(paid);
  const status = paidAmount >= total ? "Paid" : "Partial";
  const reference = transactionId || utr || pay.utr;

  await q(
    `UPDATE bookings SET paymentStatus = ?, paidAmount = ?, razorpayPaymentId = ?, upiId = ?, paidAt = NOW() WHERE id = ?`,
    [status, paidAmount, reference, upiId, booking.id]
  );
  console.log(`✅ Booking #${booking.id}: ${status}, paid ${rupees(paidAmount)} of ${rupees(total)}`);
  logEvent(
    booking.id,
    status === "Paid" ? "Fully paid" : "Payment received",
    actor,
    `${rupees(pay.amount)} (${pay.type}) by ${pay.method === "Cash" ? "cash" : "UPI"}${utr || pay.utr ? ` · UTR ${utr || pay.utr}` : ""}${
      how ? ` · ${how}` : ""
    }`
  );

  // 🔔 Email receipt to customer + alert to the decorator
  const b = { ...booking, paymentStatus: status, paidAmount };
  const amount = rupees(pay.amount);
  const balance = rupees(total - paidAmount);
  const advanceLeft = Math.max(0, advanceAmount(total) - paidAmount);
  const what = pay.type === "advance" ? "advance" : pay.type === "balance" ? "balance payment" : "payment";
  const when = b.lastDate && b.lastDate !== b.date ? `${b.date} to ${b.lastDate}` : b.date;
  const extra = [
    ["This payment", `${amount} (${pay.type})`],
    ["Paid from UPI ID", upiId],
    ["UPI reference (UTR)", utr || pay.utr],
    ["Transaction ID", transactionId],
  ];

  let title, message;
  if (status === "Paid") {
    title = "Payment complete";
    message = `We received your ${what} of ${amount}. Your ${b.eventType} (${when}) is fully paid. Thank you!`;
  } else if (advanceLeft > 0) {
    title = "Advance part received";
    message = `We received ${amount} towards your 50% advance. Please pay the remaining advance of ${rupees(advanceLeft)} from My Bookings to confirm your ${b.eventType} (${when}). UPI allows ₹1,00,000 per payment, so big advances are paid in parts.`;
  } else if (pay.type === "advance") {
    title = "Advance received — booking confirmed";
    message = `We received ${amount}. Your 50% advance of ${rupees(advanceAmount(total))} is complete and your ${b.eventType} (${when}) is confirmed. The remaining ${balance} is to be paid after the event — you can pay it by UPI from My Bookings from ${b.lastDate || b.date}.`;
  } else {
    title = "Balance part received";
    message = `We received ${amount} towards your balance. ${balance} is still due — you can pay it from My Bookings.`;
  }

  const site = String(process.env.SITE_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/$/, "");
  await notify({
    booking: b,
    recipient: "customer",
    type: "Payment",
    title,
    subject: `${title} – ${b.eventType} on ${b.date}`,
    message,
    extraDetails: extra,
    buttons: [{ label: "View / print receipt", url: `${site}/payment-success/${b.id}` }],
  });
  await notify({
    booking: b,
    recipient: "admin",
    type: "Payment",
    title,
    subject: `${b.name} paid ${amount} (${pay.type}) – Booking #${b.id}`,
    message: `${b.name} paid ${amount} (${what}) by ${pay.method === "Cash" ? "cash" : "UPI"} for ${b.eventType} (${when}).${
      status === "Paid" ? " Booking is fully paid." : ` Still to collect: ${balance}.`
    }`,
    extraDetails: extra,
  });

  return { status, paidAmount };
};
