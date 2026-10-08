import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { toast } from "../utils/toast";
import { API, adminFetch } from "../api";
import { bookingParts, lastEventDate, findEvent, timeLabel } from "../data/events";
import { amountFromLabel, advanceAmount } from "../data/paymentRules";
import { bookingDesign, designImage } from "../data/designImages";

// ✅ Shared pieces of the admin panel (layout by Samiksha, in the website's plum & gold brand)

export const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
export const niceDate = (d) =>
  d ? new Date(`${String(d).slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";
export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const bookingDates = (b) => {
  const last = lastEventDate(b);
  return last && last !== b.date
    ? `${niceDate(b.date)} → ${niceDate(last)}`
    : `${niceDate(b.date)}${b.eventTime ? `, ${timeLabel(b.eventTime)}` : ""}`;
};
export const bookingTotal = (b) => amountFromLabel(b.package);
export const bookingDue = (b) => Math.max(0, bookingTotal(b) - Number(b.paidAmount || 0));

// Where a booking stands (used for badges and the status filter)
export const bookingStage = (b) => {
  if (b.status === "Cancelled") return "Cancelled";
  if (b.quoteStatus === "Requested") return "Needs quote";
  if (b.quoteStatus === "Quoted") return "Quote sent";
  if (b.quoteStatus === "Declined") return b.cancelledBy === "system" ? "Expired" : "Declined";
  const paid = Number(b.paidAmount || 0);
  const total = bookingTotal(b);
  if (paid >= total && total > 0) return lastEventDate(b) < todayISO() ? "Completed" : "Paid";
  if (b.paymentMethod === "Cash") return "Confirmed";
  return paid >= advanceAmount(total) ? "Confirmed" : "Pending";
};

const STAGE_STYLE = {
  Cancelled: "bg-[#ffe2e2] text-[#cc0000]",
  Declined: "bg-[#ffe2e2] text-[#cc0000]",
  Expired: "bg-gray-100 text-gray-500",
  "Needs quote": "bg-[#fff4d6] text-[#c58c00]",
  "Quote sent": "bg-purple-100 text-purple-700",
  Pending: "bg-[#fff4d6] text-[#c58c00]",
  Confirmed: "bg-[#dff6e4] text-[#1a7f3c]",
  Paid: "bg-[#dff6e4] text-[#1a7f3c]",
  Completed: "bg-gray-100 text-gray-600",
  Submitted: "bg-blue-50 text-blue-700",
  Rejected: "bg-[#ffe2e2] text-[#cc0000]",
  Low: "bg-[#fff4d6] text-[#c58c00]",
};
export const Badge = ({ children, tone }) => (
  <span className={`text-xs font-medium px-2.5 py-1 rounded-full whitespace-nowrap ${STAGE_STYLE[tone || children] || "bg-gray-100 text-gray-600"}`}>
    {children}
  </span>
);

export const Card = ({ className = "", children }) => (
  <div className={`bg-white rounded-2xl border border-purple-100 shadow-soft ${className}`}>{children}</div>
);

export const PageHeader = ({ title, subtitle, action }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
    <div>
      <h1 className="font-display text-3xl text-purple-900">{title}</h1>
      {subtitle && <p className="text-sm text-ink/60 mt-1">{subtitle}</p>}
    </div>
    {action}
  </div>
);

export const PrimaryButton = ({ children, className = "", ...props }) => (
  <button
    {...props}
    className={`inline-flex items-center gap-2 bg-purple-700 hover:bg-purple-800 text-white px-5 py-2.5 rounded-full text-sm font-medium shadow-soft transition disabled:opacity-50 ${className}`}
  >
    {children}
  </button>
);

export const StatCard = ({ icon, label, value, hint }) => (
  <Card className="p-4 sm:p-5 min-w-0">
    <p className="text-sm text-ink/60">{label}</p>
    <p className="font-display text-2xl sm:text-3xl text-purple-900 mt-1 break-words">{value}</p>
    {hint && <p className="text-xs text-gold-700 mt-1">{hint}</p>}
  </Card>
);

export const Pills = ({ options, value, onChange }) => (
  <div className="flex flex-wrap gap-2">
    {options.map((o) => {
      const [key, label] = Array.isArray(o) ? o : [o, o];
      return (
        <button
          key={key}
          onClick={() => onChange(key)}
          className={`px-4 py-1.5 rounded-full text-sm font-medium transition ${
            value === key ? "bg-purple-700 text-white" : "bg-white border border-purple-100 text-gray-600 hover:border-purple-700"
          }`}
        >
          {label}
        </button>
      );
    })}
  </div>
);

export const Modal = ({ title, onClose, children, wide = false }) => (
  <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4" onMouseDown={onClose}>
    <div
      onMouseDown={(e) => e.stopPropagation()}
      className={`bg-white w-full ${wide ? "sm:max-w-2xl" : "sm:max-w-lg"} rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[92vh] overflow-y-auto`}
    >
      <div className="flex items-center justify-between px-5 py-4 border-b sticky top-0 bg-white">
        <h3 className="font-display text-xl text-purple-900">{title}</h3>
        <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-700" aria-label="Close">
          <X size={20} />
        </button>
      </div>
      <div className="p-5">{children}</div>
    </div>
  </div>
);

export const Field = ({ label, children, hint }) => (
  <label className="block">
    <span className="text-sm font-medium text-gray-700">{label}</span>
    <div className="mt-1">{children}</div>
    {hint && <span className="text-xs text-gray-400">{hint}</span>}
  </label>
);
export const inputCls = "w-full border border-purple-100 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-purple-300 focus:border-purple-700";

export const Empty = ({ icon, text, action }) => (
  <div className="flex flex-col items-center justify-center py-14 text-gray-400">
    <div className="mb-3">{icon}</div>
    <p className="font-medium">{text}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Spinner = () => (
  <div className="flex justify-center py-16">
    <div className="w-8 h-8 border-4 border-purple-700 border-t-transparent rounded-full animate-spin" />
  </div>
);

export const SearchBox = ({ value, onChange, placeholder }) => (
  <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`${inputCls} sm:max-w-xs bg-white`} />
);

// Load admin data from the server: const { data, loading, reload } = useAdminData("/admin/customers")
export const useAdminData = (path, initial = []) => {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(
    (quiet = false) => {
      if (!quiet) setLoading(true);
      return adminFetch(`${API}${path}`)
        .then((r) => r.json())
        .then((d) => setData(d?.error ? initial : d))
        .catch(() => toast.error("Something went wrong", "Please check your connection and try again"))
        .finally(() => setLoading(false));
    },
    [path]
  );
  useEffect(() => {
    reload();
  }, [reload]);
  return { data, setData, loading, reload };
};

// POST / PUT / DELETE helper that shows the server's error message
export const send = async (method, path, body) => {
  const res = await adminFetch(`${API}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || data.message || "Something went wrong");
    err.status = res.status;
    throw err;
  }
  return data;
};

// Theme photo(s) chosen for a booking (wedding: one per function)
export const DesignTag = ({ booking }) => {
  const event = findEvent(booking.eventType);
  const parts = bookingParts(booking);
  if (parts) {
    return (
      <div className="space-y-1">
        {parts.map((p) => {
          const d = bookingDesign(event, p.design, p.designTitle);
          return (
            <div key={p.name} className="flex items-center gap-2 text-xs text-gray-600">
              {d ? <img src={designImage(d.file)} alt="" className="w-8 h-8 rounded object-cover" /> : <span className="w-8 h-8 rounded bg-purple-100" />}
              <span>
                <b className="font-medium">{p.name}</b> · {niceDate(p.date)}
                {p.time ? `, ${timeLabel(p.time)}` : ""}
                {d ? ` · ${d.title}` : ""}
              </span>
            </div>
          );
        })}
      </div>
    );
  }
  const d = bookingDesign(event, booking.design, booking.designTitle);
  if (d)
    return (
      <div className="flex items-center gap-2 text-xs text-gray-500">
        <img src={designImage(d.file)} alt="" className="w-8 h-8 rounded object-cover" /> {d.title}
      </div>
    );
  if (booking.quoteStatus) return <span className="text-xs text-pink-600">Custom theme</span>;
  return null;
};

// Download rows as a CSV file (opens in Excel)
export const downloadCSV = (filename, rows) => {
  if (!rows.length) return toast.info("Nothing to export");
  const cols = Object.keys(rows[0]);
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [cols.map(esc).join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\r\n");
  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};
