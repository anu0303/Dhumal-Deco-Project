import { useMemo, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { toast } from "../utils/toast";
import { CalendarCheck, ChevronDown, ChevronUp } from "lucide-react";
import {
  Card,
  PageHeader,
  Pills,
  SearchBox,
  Spinner,
  Empty,
  PrimaryButton,
  Badge,
  Modal,
  Field,
  inputCls,
  DesignTag,
  rupees,
  bookingDates,
  bookingStage,
  bookingTotal,
  bookingDue,
  useAdminData,
  send,
} from "./ui";
import RecordPayment from "./RecordPayment";
import AddBooking from "./AddBooking";
import BookingTimeline from "../components/BookingTimeline";

const FILTERS = ["All", "Pending", "Confirmed", "Paid", "Completed", "Needs quote", "Cancelled"];

// ✅ Bookings — every booking made on the website (Samiksha's layout, real data)
export default function Bookings() {
  const { refreshCounts } = useOutletContext() || {};
  const { data: bookings, loading, reload } = useAdminData("/bookings");
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(null);
  const [paying, setPaying] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(params.get("add") === "1"); // "+ Add booking" (phone / in person)

  const shown = useMemo(() => {
    const s = search.trim().toLowerCase();
    return bookings.filter(
      (b) =>
        (filter === "All" || bookingStage(b) === filter) &&
        (!s || [b.id, b.name, b.email, b.contact, b.eventType, b.package, b.venue].some((v) => String(v || "").toLowerCase().includes(s)))
    );
  }, [bookings, filter, search]);

  const cancel = async () => {
    setBusy(true);
    try {
      await send("DELETE", `/bookings/${cancelling.id}`, { reason });
      toast.success("Booking cancelled — customer informed by email");
      setCancelling(null);
      setReason("");
      reload(true);
      refreshCounts?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Bookings"
        subtitle={`${bookings.length} total bookings`}
        action={<PrimaryButton onClick={() => setAdding(true)}>+ Add booking</PrimaryButton>}
      />

      <div className="flex flex-col lg:flex-row lg:items-center gap-3 mb-5">
        <SearchBox value={search} onChange={setSearch} placeholder="Search name, phone, event, #id..." />
        <Pills options={FILTERS} value={filter} onChange={setFilter} />
      </div>

      <Card className="overflow-x-auto">
        {loading ? (
          <Spinner />
        ) : shown.length === 0 ? (
          <Empty icon={<CalendarCheck size={40} />} text="No bookings found" />
        ) : (
          <table className="w-full text-sm min-w-[950px]">
            <thead className="bg-purple-50 text-gray-500 text-left">
              <tr>
                {["ID", "Customer", "Event", "Date", "Venue", "Guests", "Amount", "Status", "Actions"].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((b) => {
                const stage = bookingStage(b);
                const due = bookingDue(b);
                const canPay = b.status !== "Cancelled" && due > 0 && (!b.quoteStatus || b.quoteStatus === "Accepted");
                return [
                  <tr key={b.id} className="border-t hover:bg-purple-50/40 align-top">
                    <td className="px-4 py-3 font-medium text-purple-700">#{b.id}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{b.name}</p>
                      <p className="text-xs text-gray-400">{b.contact}</p>
                      {b.bookedBy && <p className="text-[11px] text-purple-600">by {b.bookedBy}</p>}
                      {b.source && <p className="text-[11px] text-gold-700">{b.source === "Phone" ? "By phone" : "In person"}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <p>{b.eventType}</p>
                      <p className="text-xs text-gray-400 max-w-[180px] truncate">{b.package.split(" - ")[0]}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{bookingDates(b)}</td>
                    <td className="px-4 py-3 max-w-[140px] truncate">{b.venue}</td>
                    <td className="px-4 py-3">{b.guests}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p>{rupees(bookingTotal(b))}</p>
                      <p className="text-xs text-gray-400">
                        {b.paymentMethod} · paid {rupees(b.paidAmount)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge>{stage}</Badge>
                      {Number(b.pendingAmount) > 0 && <p className="text-xs text-blue-600 mt-1">UPI to verify</p>}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1">
                        {canPay && (
                          <button onClick={() => setPaying(b)} className="text-xs font-medium text-green-700 hover:underline">
                            Record payment
                          </button>
                        )}
                        {b.status !== "Cancelled" && (
                          <button onClick={() => setCancelling(b)} className="text-xs text-red-500 hover:underline">
                            Cancel booking
                          </button>
                        )}
                        <button onClick={() => setOpen(open === b.id ? null : b.id)} className="text-xs text-gray-500 flex items-center gap-1">
                          Details {open === b.id ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                        </button>
                      </div>
                    </td>
                  </tr>,
                  open === b.id && (
                    <tr key={`${b.id}-d`} className="bg-purple-50">
                      <td colSpan={9} className="px-6 py-4">
                        <div className="grid md:grid-cols-3 gap-4 text-sm">
                          <div>
                            <p className="text-xs text-gray-400 mb-1">Customer</p>
                            <p>{b.name}</p>
                            {b.email ? <p className="text-gray-500">{b.email}</p> : <p className="text-gray-400">No email</p>}
                            <p className="text-gray-500">+91 {b.contact}</p>
                            {b.bookedBy && <p className="text-xs text-purple-700 mt-1">Booked by {b.bookedBy} (account)</p>}
                            {b.source && <p className="text-xs text-gold-700 mt-1">You added this booking ({b.source === "Phone" ? "phone" : "in person"})</p>}
                            {b.adminNote && <p className="text-xs text-gray-600 mt-1 italic">Your note: {b.adminNote}</p>}
                          </div>
                          <div>
                            <p className="text-xs text-gray-400 mb-1">Package & theme</p>
                            <p className="mb-1">{b.package}</p>
                            <DesignTag booking={b} />
                          </div>
                          <div>
                            <p className="text-xs text-gray-400 mb-1">Payment</p>
                            <p>
                              {b.paymentMethod} · paid {rupees(b.paidAmount)} of {rupees(bookingTotal(b))}
                            </p>
                            {due > 0 && b.status !== "Cancelled" && <p className="text-[#c58c00]">Due: {rupees(due)}</p>}
                            {b.status === "Cancelled" && (
                              <p className="text-red-500">
                                Cancelled{b.cancelledBy === "customer" ? " by the customer" : ""}{b.cancelReason ? ` — ${b.cancelReason}` : ""}
                                {Number(b.paidAmount) > 0 ? " · refund as per policy" : ""}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="mt-4 max-w-xl">
                          <p className="text-xs text-gray-400 mb-2">History</p>
                          <BookingTimeline bookingId={b.id} admin />
                        </div>
                      </td>
                    </tr>
                  ),
                ];
              })}
            </tbody>
          </table>
        )}
      </Card>

      {adding && (
        <AddBooking
          onClose={() => {
            setAdding(false);
            if (params.get("add")) setParams({}, { replace: true });
          }}
          onSaved={() => {
            reload(true);
            refreshCounts?.();
          }}
        />
      )}

      {paying && (
        <RecordPayment
          booking={paying}
          onClose={() => setPaying(null)}
          onSaved={() => {
            reload(true);
            refreshCounts?.();
          }}
        />
      )}

      {cancelling && (
        <Modal title={`Cancel booking #${cancelling.id}?`} onClose={() => setCancelling(null)}>
          <p className="text-sm text-gray-600">
            {cancelling.name}'s {cancelling.eventType} on {bookingDates(cancelling)}. The customer gets a cancellation email and the booking
            stays in your records as <b>Cancelled</b>.
          </p>
          {Number(cancelling.paidAmount) > 0 && (
            <p className="text-sm bg-[#fff4d6] text-[#8a6200] rounded-xl p-3 mt-3">
              They have paid {rupees(cancelling.paidAmount)} — refund it as per your Cancellation & Refund Policy.
            </p>
          )}
          <div className="mt-4">
            <Field label="Reason (sent to the customer, optional)">
              <input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} className={inputCls} placeholder="e.g. Date not available" />
            </Field>
          </div>
          <div className="flex justify-end gap-3 mt-5">
            <button onClick={() => setCancelling(null)} className="px-4 py-2.5 rounded-xl border text-sm">
              Keep booking
            </button>
            <button onClick={cancel} disabled={busy} className="px-4 py-2.5 rounded-xl bg-red-500 text-white text-sm disabled:opacity-50">
              {busy ? "Cancelling..." : "Cancel booking"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
