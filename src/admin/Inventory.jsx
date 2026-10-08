import { useMemo, useState } from "react";
import { toast } from "../utils/toast";
import { Plus, Pencil, Trash2, CalendarPlus, X, Box, Users, Truck, Package } from "lucide-react";
import { bookingParts } from "../data/events";
import { Card, PageHeader, Pills, Spinner, Empty, Modal, Field, inputCls, PrimaryButton, rupees, niceDate, todayISO, useAdminData, send } from "./ui";

const TABS = [
  ["reusable", "Reusable"],
  ["consumable", "Consumable"],
  ["staff", "Staff"],
  ["vehicles", "Transport"],
];
const KIND = { reusable: "item", consumable: "item", staff: "staff", vehicles: "vehicle" };
const API_KIND = { reusable: "items", consumable: "items", staff: "staff", vehicles: "vehicles" };
const BLANK = {
  reusable: { category: "reusable", name: "", total: "", unit: "pcs" },
  consumable: { category: "consumable", name: "", total: "", available: "", unit: "pcs" },
  staff: { name: "", role: "", daily_rate: "", phone: "" },
  vehicles: { name: "", vendor: "", cost_per_day: "" },
};

// ✅ Inventory — decoration items, staff and vehicles, assigned to real bookings (Samiksha's design)
export default function Inventory() {
  const [tab, setTab] = useState("reusable");
  const items = useAdminData("/admin/inventory/items");
  const staff = useAdminData("/admin/inventory/staff");
  const vehicles = useAdminData("/admin/inventory/vehicles");
  const bookings = useAdminData("/bookings");
  const [editing, setEditing] = useState(null);
  const [assigning, setAssigning] = useState(null); // resource
  const [busy, setBusy] = useState(false);

  const sources = { reusable: items, consumable: items, staff, vehicles };
  const src = sources[tab];
  const list = useMemo(
    () => (tab === "reusable" || tab === "consumable" ? items.data.filter((i) => i.category === tab) : src.data),
    [tab, items.data, src.data]
  );
  const openBookings = bookings.data.filter((b) => b.status !== "Cancelled" && (b.lastDate || b.date) >= todayISO());
  const today = todayISO();

  const saveResource = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const path = `/admin/inventory/${API_KIND[tab]}`;
      if (editing.id) await send("PUT", `${path}/${editing.id}`, editing);
      else await send("POST", path, editing);
      toast.success("Changes saved");
      setEditing(null);
      src.reload(true);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (r) => {
    if (!window.confirm(`Delete ${r.name}? Its booking assignments are removed too.`)) return;
    try {
      await send("DELETE", `/admin/inventory/${API_KIND[tab]}/${r.id}`);
      toast.success("Deleted");
      src.reload(true);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const unassign = async (a) => {
    try {
      await send("DELETE", `/admin/assignments/${a.id}`);
      src.reload(true);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const upcoming = (r) => (r.assignments || []).filter((a) => a.date >= today && a.bookingStatus !== "Cancelled");
  const usedOn = (r, date) => (r.assignments || []).filter((a) => a.date === date).reduce((s, a) => s + a.qty, 0);

  const AssignmentList = ({ r }) =>
    upcoming(r).length === 0 ? (
      <p className="text-xs text-green-600 mt-2">● Available — not assigned to any upcoming booking</p>
    ) : (
      <div className="mt-2 space-y-1">
        {upcoming(r).map((a) => (
          <div key={a.id} className="flex items-center justify-between text-xs bg-purple-50 rounded-lg px-2 py-1.5">
            <span>
              {niceDate(a.date)} · #{a.booking_id} {a.bookingName} ({a.eventType}){a.qty > 1 || KIND[tab] === "item" ? ` · ${a.qty} ${r.unit || ""}` : ""}
            </span>
            <button onClick={() => unassign(a)} className="text-gray-400 hover:text-red-500" aria-label="Remove">
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    );

  const cardActions = (r) => (
    <div className="flex gap-1">
      {tab !== "consumable" && (
        <button onClick={() => setAssigning(r)} className="p-2 rounded-lg hover:bg-purple-100 text-purple-700" title="Assign to a booking" aria-label="Assign">
          <CalendarPlus size={16} />
        </button>
      )}
      <button onClick={() => setEditing({ ...r, category: r.category || BLANK[tab].category })} className="p-2 rounded-lg hover:bg-gray-100 text-gray-600" aria-label="Edit">
        <Pencil size={16} />
      </button>
      <button onClick={() => remove(r)} className="p-2 rounded-lg hover:bg-red-50 text-red-500" aria-label="Delete">
        <Trash2 size={16} />
      </button>
    </div>
  );

  const addLabel = { reusable: "Add Item", consumable: "Add Item", staff: "Add Staff", vehicles: "Add Vehicle" }[tab];
  const icons = { reusable: <Box size={40} />, consumable: <Package size={40} />, staff: <Users size={40} />, vehicles: <Truck size={40} /> };

  return (
    <div>
      <PageHeader
        title="Inventory Management"
        subtitle="Track items, staff and transport — and which booking they're used for"
        action={
          <PrimaryButton onClick={() => setEditing({ ...BLANK[tab] })}>
            <Plus size={16} /> {addLabel}
          </PrimaryButton>
        }
      />
      <div className="mb-5">
        <Pills options={TABS} value={tab} onChange={setTab} />
      </div>

      {src.loading ? (
        <Spinner />
      ) : list.length === 0 ? (
        <Card>
          <Empty icon={icons[tab]} text="Nothing added yet" />
        </Card>
      ) : tab === "consumable" ? (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm min-w-[600px]">
            <thead className="bg-purple-50 text-gray-500 text-left">
              <tr>
                {["Item", "Left", "Total", "Stock", ""].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((r) => {
                const pct = r.total ? Math.round((r.available / r.total) * 100) : 0;
                return (
                  <tr key={r.id} className="border-t">
                    <td className="px-4 py-3 font-medium">
                      {r.name} {pct < 30 && <span className="ml-2 text-[11px] bg-[#fff4d6] text-[#c58c00] px-2 py-0.5 rounded-full">Low stock</span>}
                    </td>
                    <td className="px-4 py-3">
                      {r.available} {r.unit}
                    </td>
                    <td className="px-4 py-3">
                      {r.total} {r.unit}
                    </td>
                    <td className="px-4 py-3 w-48">
                      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div className={`h-2 rounded-full ${pct >= 70 ? "bg-green-500" : pct >= 30 ? "bg-yellow-500" : "bg-red-500"}`} style={{ width: `${pct}%` }} />
                      </div>
                      <p className="text-xs text-gray-400 mt-1">{pct}% left</p>
                    </td>
                    <td className="px-4 py-3">{cardActions(r)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      ) : (
        <div className={tab === "reusable" ? "space-y-3" : "grid sm:grid-cols-2 xl:grid-cols-3 gap-4"}>
          {list.map((r) => (
            <Card key={r.id} className="p-4">
              <div className="flex justify-between gap-3">
                <div className="flex gap-3 min-w-0">
                  {tab === "staff" && (
                    <div className="w-11 h-11 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center font-bold shrink-0">{r.name.charAt(0)}</div>
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold">{r.name}</p>
                    <p className="text-sm text-gray-500">
                      {tab === "reusable" && `${r.total} ${r.unit} owned · free today: ${r.total - usedOn(r, today)}`}
                      {tab === "staff" && `${r.role} · ${rupees(r.daily_rate)}/day${r.phone ? ` · +91 ${r.phone}` : ""}`}
                      {tab === "vehicles" && `${r.vendor} · ${rupees(r.cost_per_day)}/day`}
                    </p>
                  </div>
                </div>
                {cardActions(r)}
              </div>
              <AssignmentList r={r} />
            </Card>
          ))}
        </div>
      )}

      {/* ADD / EDIT */}
      {editing && (
        <Modal title={`${editing.id ? "Edit" : "Add"} ${addLabel.replace("Add ", "")}`} onClose={() => setEditing(null)}>
          <form onSubmit={saveResource} className="space-y-4">
            <Field label="Name">
              <input value={editing.name} maxLength={100} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className={inputCls} />
            </Field>
            {(tab === "reusable" || tab === "consumable") && (
              <div className="grid grid-cols-3 gap-3">
                <Field label="Total">
                  <input type="number" min="1" value={editing.total} onChange={(e) => setEditing({ ...editing, total: e.target.value })} className={inputCls} />
                </Field>
                {tab === "consumable" ? (
                  <Field label="Left">
                    <input type="number" min="0" value={editing.available} onChange={(e) => setEditing({ ...editing, available: e.target.value })} className={inputCls} />
                  </Field>
                ) : (
                  <span />
                )}
                <Field label="Unit">
                  <input value={editing.unit} maxLength={20} onChange={(e) => setEditing({ ...editing, unit: e.target.value })} className={inputCls} placeholder="pcs, rolls…" />
                </Field>
              </div>
            )}
            {tab === "staff" && (
              <>
                <Field label="Role">
                  <input value={editing.role} onChange={(e) => setEditing({ ...editing, role: e.target.value })} className={inputCls} placeholder="Lead Decorator, Helper…" />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Daily rate (₹)">
                    <input type="number" min="0" value={editing.daily_rate} onChange={(e) => setEditing({ ...editing, daily_rate: e.target.value })} className={inputCls} />
                  </Field>
                  <Field label="Mobile (optional)">
                    <input value={editing.phone || ""} onChange={(e) => setEditing({ ...editing, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })} className={inputCls} />
                  </Field>
                </div>
              </>
            )}
            {tab === "vehicles" && (
              <div className="grid grid-cols-2 gap-3">
                <Field label="Vendor / owner">
                  <input value={editing.vendor} onChange={(e) => setEditing({ ...editing, vendor: e.target.value })} className={inputCls} />
                </Field>
                <Field label="Cost per day (₹)">
                  <input type="number" min="0" value={editing.cost_per_day} onChange={(e) => setEditing({ ...editing, cost_per_day: e.target.value })} className={inputCls} />
                </Field>
              </div>
            )}
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2.5 rounded-xl border text-sm">
                Cancel
              </button>
              <PrimaryButton type="submit" disabled={busy}>
                {busy ? "Saving..." : "Save"}
              </PrimaryButton>
            </div>
          </form>
        </Modal>
      )}

      {assigning && (
        <AssignModal
          resource={assigning}
          kind={KIND[tab]}
          bookings={openBookings}
          onClose={() => setAssigning(null)}
          onSaved={() => {
            setAssigning(null);
            src.reload(true);
          }}
        />
      )}
    </div>
  );
}

// Assign one resource to a booking on a date (asks again if it's already busy that day)
function AssignModal({ resource, kind, bookings, onClose, onSaved }) {
  const [bookingId, setBookingId] = useState(bookings[0]?.id || "");
  const booking = bookings.find((b) => String(b.id) === String(bookingId));
  const dates = booking ? bookingParts(booking)?.map((p) => [p.date, `${niceDate(p.date)} · ${p.name}`]) || [[booking.date, niceDate(booking.date)]] : [];
  const [date, setDate] = useState(dates[0]?.[0] || "");
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);

  const assign = async (force = false) => {
    setBusy(true);
    try {
      await send("POST", "/admin/assignments", { kind, resource_id: resource.id, booking_id: bookingId, date: date || dates[0]?.[0], qty: Number(qty), force });
      toast.success(`${resource.name} assigned`);
      onSaved();
    } catch (err) {
      if (err.status === 409 && window.confirm(`${err.message}\n\nAssign anyway?`)) return assign(true);
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Assign ${resource.name}`} onClose={onClose}>
      {bookings.length === 0 ? (
        <p className="text-sm text-gray-500">There are no upcoming bookings to assign to.</p>
      ) : (
        <div className="space-y-4">
          <Field label="Booking">
            <select
              value={bookingId}
              onChange={(e) => {
                setBookingId(e.target.value);
                setDate("");
              }}
              className={inputCls}
            >
              {bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  #{b.id} · {b.name} · {b.eventType} · {niceDate(b.date)}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date">
              <select value={date || dates[0]?.[0] || ""} onChange={(e) => setDate(e.target.value)} className={inputCls}>
                {dates.map(([d, label]) => (
                  <option key={d + label} value={d}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            {kind === "item" && (
              <Field label={`Quantity (${resource.unit})`}>
                <input type="number" min="1" max={resource.total} value={qty} onChange={(e) => setQty(e.target.value)} className={inputCls} />
              </Field>
            )}
          </div>
          <div className="flex justify-end gap-3">
            <button onClick={onClose} className="px-4 py-2.5 rounded-xl border text-sm">
              Cancel
            </button>
            <PrimaryButton onClick={() => assign(false)} disabled={busy}>
              {busy ? "Saving..." : "Assign"}
            </PrimaryButton>
          </div>
        </div>
      )}
    </Modal>
  );
}
