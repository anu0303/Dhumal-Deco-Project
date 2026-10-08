import { useEffect, useMemo, useState } from "react";
import { toast } from "../utils/toast";
import { Package2, Plus, Pencil, EyeOff, Eye, CalendarDays } from "lucide-react";
import { EVENTS } from "../data/events";
import { designImage, shownDesigns } from "../data/designImages";
import { loadCatalog } from "../api";
import { Card, PageHeader, Pills, Spinner, Empty, Modal, Field, inputCls, PrimaryButton, useAdminData, send } from "./ui";

const EVENT_NAMES = EVENTS.map((e) => e.name);

// ✅ Events & Packages — the prices customers see. Changes are live on the website immediately.
export default function Packages() {
  const { data: rows, loading, reload } = useAdminData("/admin/packages");
  const [filter, setFilter] = useState("All");
  const [editing, setEditing] = useState(null); // {} = new
  const [busy, setBusy] = useState(false);

  // Same order as on the website (Birthday, Wedding, …), then the package order
  const shown = useMemo(
    () =>
      rows
        .filter((p) => filter === "All" || p.eventType === filter)
        .sort((a, b) => EVENT_NAMES.indexOf(a.eventType) - EVENT_NAMES.indexOf(b.eventType) || a.sortOrder - b.sortOrder || a.id - b.id),
    [rows, filter]
  );

  const afterChange = async (msg) => {
    toast.success(msg);
    await reload(true);
    await loadCatalog(); // the website (this browser) shows the new prices straight away
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = { eventType: editing.eventType, name: editing.name, price: Number(editing.price), description: editing.description, active: editing.active !== 0 };
      if (editing.id) await send("PUT", `/admin/packages/${editing.id}`, body);
      else await send("POST", "/admin/packages", body);
      setEditing(null);
      afterChange(editing.id ? "Package updated — live on the website" : "Package added — live on the website");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (p) => {
    try {
      await send("PUT", `/admin/packages/${p.id}`, { active: Number(p.active) ? 0 : 1 });
      afterChange(Number(p.active) ? `${p.name} hidden from the website` : `${p.name} is back on the website`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const photoFor = (p) => {
    const pkg = EVENTS.find((e) => e.name === p.eventType)?.packages.find((x) => x.id === p.id);
    const d = shownDesigns(pkg)[0];
    return d && designImage(d.file);
  };

  return (
    <div>
      <PageHeader
        title="Events & Packages"
        subtitle="Change prices, add new packages or hide ones you don't offer — the website updates immediately"
        action={
          <PrimaryButton onClick={() => setEditing({ eventType: filter === "All" ? EVENT_NAMES[0] : filter, name: "", price: "", description: "" })}>
            <Plus size={16} /> Add Package
          </PrimaryButton>
        }
      />

      <EventsPerDay />

      <Card className="p-3 mb-5">
        <Pills options={["All", ...EVENT_NAMES]} value={filter} onChange={setFilter} />
      </Card>

      {loading ? (
        <Spinner />
      ) : shown.length === 0 ? (
        <Card>
          <Empty icon={<Package2 size={40} />} text="No packages found" />
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {shown.map((p) => {
            const img = photoFor(p);
            const hidden = !Number(p.active);
            return (
              <Card key={p.id} className={`overflow-hidden flex flex-col ${hidden ? "opacity-60" : ""}`}>
                {img ? <img src={img} alt="" className="h-32 w-full object-cover" /> : <div className="h-32 bg-purple-100 flex items-center justify-center text-purple-700"><Package2 /></div>}
                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-purple-700">{p.eventType}</p>
                      <p className="font-semibold">{p.name}</p>
                    </div>
                    {hidden && <span className="text-[11px] bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full h-fit">Hidden</span>}
                  </div>
                  <p className="text-sm text-gray-500 mt-1 flex-1">{p.description || "—"}</p>
                  <div className="flex items-center justify-between mt-3">
                    <p className="text-lg font-bold text-purple-700">₹ {Number(p.price).toLocaleString("en-IN")}</p>
                    <div className="flex gap-1">
                      <button onClick={() => setEditing({ ...p })} className="p-2 rounded-lg hover:bg-gray-100 text-gray-600" aria-label="Edit">
                        <Pencil size={16} />
                      </button>
                      <button onClick={() => toggle(p)} className="p-2 rounded-lg hover:bg-gray-100 text-gray-600" aria-label={hidden ? "Show" : "Hide"} title={hidden ? "Show on website" : "Hide from website"}>
                        {hidden ? <Eye size={16} /> : <EyeOff size={16} />}
                      </button>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {editing && (
        <Modal title={editing.id ? "Edit Package" : "Add Package"} onClose={() => setEditing(null)}>
          <form onSubmit={save} className="space-y-4">
            <Field label="Event">
              <select value={editing.eventType} disabled={!!editing.id} onChange={(e) => setEditing({ ...editing, eventType: e.target.value })} className={inputCls}>
                {EVENT_NAMES.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </Field>
            <Field label="Package name">
              <input value={editing.name} maxLength={100} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className={inputCls} placeholder="e.g. Sweet 16 Party" />
            </Field>
            <Field label="What's included" hint="Shown to customers under the package name">
              <input value={editing.description || ""} maxLength={255} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className={inputCls} placeholder="Balloon arch, backdrop, cake table" />
            </Field>
            <Field label="Price (₹)" hint={editing.id ? "Existing bookings keep the price they booked at" : null}>
              <input type="number" min="1000" value={editing.price} onChange={(e) => setEditing({ ...editing, price: e.target.value })} className={inputCls} />
            </Field>
            {!editing.id && <p className="text-xs text-gray-500">Add photos for the new package in <b>Our Designs</b>.</p>}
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
    </div>
  );
}

// 📅 How many events the team can decorate on one day. Dates with that many bookings are crossed out for customers.
function EventsPerDay() {
  const { data, reload } = useAdminData("/admin/settings", null);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (data?.maxEventsPerDay) setValue(String(data.maxEventsPerDay));
  }, [data?.maxEventsPerDay]);

  const save = async () => {
    setSaving(true);
    try {
      await send("PUT", "/admin/settings", { maxEventsPerDay: Number(value) });
      toast.success("Saved — the booking calendar is updated");
      reload(true);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-5 mb-5 flex flex-col md:flex-row md:items-center gap-4 justify-between">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center shrink-0">
          <CalendarDays size={18} />
        </span>
        <div>
          <p className="font-medium text-ink">Events you can take on one day</p>
          <p className="text-sm text-gray-500">
            When a date has this many bookings, customers see it crossed out and can't book it.
            {data?.busiestDay && (
              <>
                {" "}Busiest upcoming day:{" "}
                {new Date(`${data.busiestDay.date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} (
                {data.busiestDay.bookings} booking{data.busiestDay.bookings > 1 ? "s" : ""}).
              </>
            )}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <input
          type="number"
          min="1"
          max="50"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 2))}
          className={`${inputCls} w-24 text-center`}
          aria-label="Events per day"
        />
        <PrimaryButton onClick={save} disabled={saving || !value || Number(value) === data?.maxEventsPerDay}>
          {saving ? "Saving..." : "Save"}
        </PrimaryButton>
      </div>
    </Card>
  );
}
