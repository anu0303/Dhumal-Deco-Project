import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { toast } from "../utils/toast";
import { PenLine } from "lucide-react";
import { SERVER } from "../api";
import { quoteReplyBy, isExpired, QUOTE_REPLY_DAYS } from "../data/paymentRules";
import { Card, PageHeader, Spinner, Empty, Badge, Modal, Field, inputCls, PrimaryButton, rupees, bookingDates, bookingTotal, useAdminData, send } from "./ui";

const TONE = { Requested: "Needs quote", Quoted: "Quote sent", Accepted: "Confirmed", Declined: "Declined" };
const stageOf = (b) => (isExpired(b) ? "Expired" : TONE[b.quoteStatus]);
// Requests expire if nobody answers in time (see backend/quoteExpiry.js)
const replyBy = (b) =>
  quoteReplyBy(b)?.toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

// ✅ Custom Requests — customers' own theme ideas; the decorator sends a price quote
export default function CustomRequests() {
  const { refreshCounts } = useOutletContext() || {};
  const { data: rows, loading, reload } = useAdminData("/admin/custom-requests");
  const [quotes, setQuotes] = useState({});
  const [busy, setBusy] = useState(null);
  const [declining, setDeclining] = useState(null); // request the decorator can't do
  const [reason, setReason] = useState("");

  const decline = async () => {
    if (reason.trim().length < 5) return toast.error("Please write a short reason for the customer");
    setBusy(declining.id);
    try {
      await send("PUT", `/bookings/${declining.id}/quote-decline`, { reason });
      toast.success("Request declined — the customer has been emailed");
      setDeclining(null);
      setReason("");
      reload(true);
      refreshCounts?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  };

  const setQuote = (id, field, value) => setQuotes((q) => ({ ...q, [id]: { ...q[id], [field]: value } }));

  const sendQuote = async (b) => {
    const q = quotes[b.id] || {};
    if (!(Number(q.amount) >= 1000)) return toast.error("Enter a quote of at least ₹1,000");
    setBusy(b.id);
    try {
      await send("PUT", `/bookings/${b.id}/quote`, { amount: Number(q.amount), note: q.note || "" });
      toast.success("Quote sent to the customer");
      reload(true);
      refreshCounts?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Custom Requests"
        subtitle={`Customers' own theme ideas — send a quote or decline within ${QUOTE_REPLY_DAYS} days, or the request expires and the date is released`}
      />
      {loading ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <Card>
          <Empty icon={<PenLine size={40} />} text="No custom theme requests yet" />
        </Card>
      ) : (
        <div className="space-y-5">
          {rows.map((b) => {
            const theme = b.customTheme ? JSON.parse(b.customTheme) : {};
            const q = quotes[b.id] || {};
            return (
              <Card key={b.id} className="p-5">
                <div className="flex flex-wrap justify-between items-start gap-3">
                  <div>
                    <h3 className="font-semibold text-lg">
                      {b.eventType} · custom theme <span className="text-sm text-gray-400">#{b.id}</span>
                    </h3>
                    <p className="text-sm text-gray-500">
                      {b.name} · +91 {b.contact} · {b.email}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      {bookingDates(b)} · {b.venue} · {b.guests} guests · {b.paymentMethod}
                    </p>
                  </div>
                  <div className="text-right">
                    <Badge tone={stageOf(b)}>{stageOf(b)}</Badge>
                    {(b.quoteStatus === "Requested" || b.quoteStatus === "Quoted") && quoteReplyBy(b) && (
                      <p className={`text-xs mt-1 ${b.quoteStatus === "Requested" ? "text-[#c58c00] font-medium" : "text-gray-400"}`}>
                        {b.quoteStatus === "Requested" ? "Reply by" : "Customer has until"} {replyBy(b)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 bg-purple-50 rounded-xl p-4">
                  <p className="text-sm whitespace-pre-line">{theme.description}</p>
                  <div className="flex flex-wrap gap-6 text-xs text-gray-500 mt-2">
                    {theme.colours && <span>Colours: {theme.colours}</span>}
                    {theme.budget && <span>Budget: {rupees(theme.budget)}</span>}
                  </div>
                  {b.photoUrls?.length > 0 && (
                    <div className="flex flex-wrap gap-3 mt-3">
                      {b.photoUrls.map((u) => (
                        <a key={u} href={`${SERVER}${u}`} target="_blank" rel="noreferrer">
                          <img src={`${SERVER}${u}`} alt="Reference" className="w-24 h-24 object-cover rounded-lg border hover:opacity-80" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                {b.quoteStatus === "Requested" && b.customerNote && (
                  <div className="mt-4 bg-gold-100/70 border border-gold-300 rounded-xl p-3 text-sm">
                    <p className="font-medium text-gold-700">The customer asked for changes to your last quote ({rupees(bookingTotal(b))}):</p>
                    <p className="mt-1 text-ink/80">“{b.customerNote}”</p>
                  </div>
                )}

                {b.quoteStatus === "Requested" || b.quoteStatus === "Quoted" ? (
                  <div className="mt-4 flex flex-wrap items-end gap-3">
                    {b.quoteStatus === "Quoted" && (
                      <p className="w-full text-sm text-purple-700">
                        Quote sent: {rupees(bookingTotal(b))} — waiting for the customer. You can update it below.
                      </p>
                    )}
                    <label className="w-40">
                      <span className="text-xs text-gray-500">Price (₹)</span>
                      <input type="number" min="1000" value={q.amount || ""} onChange={(e) => setQuote(b.id, "amount", e.target.value)} className={inputCls} placeholder="e.g. 45000" />
                    </label>
                    <label className="flex-1 min-w-[200px]">
                      <span className="text-xs text-gray-500">Note to customer (optional)</span>
                      <input value={q.note || ""} maxLength={500} onChange={(e) => setQuote(b.id, "note", e.target.value)} className={inputCls} placeholder="What's included…" />
                    </label>
                    <PrimaryButton onClick={() => sendQuote(b)} disabled={busy === b.id}>
                      {busy === b.id ? "Sending..." : b.quoteStatus === "Quoted" ? "Update quote" : b.customerNote ? "Send new quote" : "Send quote"}
                    </PrimaryButton>
                    <button
                      onClick={() => setDeclining(b)}
                      className="px-4 py-2.5 rounded-full border border-pink-200 text-pink-700 text-sm hover:bg-pink-50"
                    >
                      Can't do this theme
                    </button>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-gray-600">
                    {b.quoteStatus === "Accepted"
                      ? `Accepted at ${rupees(bookingTotal(b))} — it's now in Bookings.`
                      : isExpired(b)
                      ? b.cancelReason === "Quote not answered in time"
                        ? "Expired — the customer didn't answer your quote in time. The date is free again."
                        : `Expired — no quote was sent within ${QUOTE_REPLY_DAYS} days. The customer was told and the date is free again.`
                      : b.cancelledBy === "admin"
                      ? `You declined this request${b.cancelReason ? `: ${b.cancelReason}` : "."}`
                      : `The customer declined this quote.${b.customerNote ? ` Their note: “${b.customerNote}”` : ""}`}
                    {b.quoteNote && b.quoteStatus === "Accepted" && <span className="italic text-gray-500"> Note: “{b.quoteNote}”</span>}
                  </p>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {declining && (
        <Modal title={`Decline ${declining.name}'s request?`} onClose={() => setDeclining(null)}>
          <p className="text-sm text-gray-600">
            The customer gets a polite email with your reason, and can pick a ready design or send a new idea.
          </p>
          <div className="mt-4">
            <Field label="Reason (sent to the customer)">
              <input
                value={reason}
                maxLength={300}
                onChange={(e) => setReason(e.target.value)}
                className={inputCls}
                placeholder="e.g. We don't have the material for this theme on that date"
              />
            </Field>
          </div>
          <div className="flex justify-end gap-3 mt-5">
            <button onClick={() => setDeclining(null)} className="px-4 py-2.5 rounded-full border text-sm">
              Keep request
            </button>
            <button onClick={decline} disabled={busy === declining.id} className="px-4 py-2.5 rounded-full bg-pink-600 text-white text-sm disabled:opacity-50">
              {busy === declining.id ? "Declining..." : "Decline request"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
