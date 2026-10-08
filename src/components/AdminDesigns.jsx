import { useEffect, useState } from "react";
import { toast } from "../utils/toast";
import { ImagePlus, Trash2 } from "lucide-react";
import { EVENTS, activeEvents } from "../data/events";
import { designImage, shownDesigns } from "../data/designImages";

import { API, adminFetch } from "../api";

// ✅ Admin → "Our Designs": the decorator uploads photos of his past work.
// Customers see them on the event page and in the booking form, and can pick one as their theme.
export default function AdminDesigns() {
  const [designs, setDesigns] = useState([]);
  const [form, setForm] = useState({ eventType: activeEvents()[0]?.name || "", packageName: activeEvents()[0]?.packages[0]?.name || "", title: "" });
  const [photo, setPhoto] = useState(null); // { file, url }
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState("All");

  const load = () =>
    fetch(`${API}/designs`)
      .then((r) => r.json())
      .then((rows) => setDesigns(Array.isArray(rows) ? rows : []))
      .catch(() => toast.error("Couldn't load designs"));

  useEffect(() => {
    load();
  }, []);

  const event = EVENTS.find((e) => e.name === form.eventType);

  const choosePhoto = (file) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return toast.error("Only JPG, PNG or WEBP photos");
    if (file.size > 8 * 1024 * 1024) return toast.error("Photo must be under 8 MB");
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto({ file, url: URL.createObjectURL(file) });
  };

  const save = async (e) => {
    e.preventDefault();
    if (!photo) return toast.error("Please choose a photo");
    if (form.title.trim().length < 3) return toast.error("Please give the design a name");

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("photo", photo.file);
      fd.append("eventType", form.eventType);
      fd.append("packageName", form.packageName);
      fd.append("title", form.title.trim());
      const res = await adminFetch(`${API}/designs`, { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      toast.success("Design added — customers can now see and book it");
      URL.revokeObjectURL(photo.url);
      setPhoto(null);
      setForm((f) => ({ ...f, title: "" }));
      load();
    } catch (err) {
      toast.error("Upload failed", err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (d) => {
    if (!window.confirm(`Remove "${d.title}" from the website? Bookings that already chose it keep their photo.`)) return;
    try {
      const res = await adminFetch(`${API}/designs/${d.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast.success("Design removed");
      setDesigns((prev) => prev.filter((x) => x.id !== d.id));
    } catch {
      toast.error("Couldn't remove the design");
    }
  };

  const shown = filter === "All" ? designs : designs.filter((d) => d.eventType === filter);
  const builtInCount = EVENTS.reduce((n, e) => n + e.packages.reduce((m, p) => m + shownDesigns(p).length, 0), 0);

  return (
    <div className="space-y-8">
      {/* UPLOAD FORM */}
      <form onSubmit={save} className="bg-white rounded-2xl shadow p-6 grid md:grid-cols-[220px_1fr] gap-6">
        <label className="h-48 border-2 border-dashed rounded-xl flex flex-col items-center justify-center text-gray-400 cursor-pointer hover:border-purple-400 overflow-hidden">
          {photo ? (
            <img src={photo.url} alt="" className="w-full h-full object-cover" />
          ) : (
            <>
              <ImagePlus size={28} />
              <span className="text-sm mt-2">Choose photo</span>
              <span className="text-xs">JPG / PNG / WEBP, max 8 MB</span>
            </>
          )}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => choosePhoto(e.target.files?.[0])} />
        </label>

        <div className="space-y-3">
          <p className="font-semibold text-gray-800">Add a design from your work</p>
          <div className="grid sm:grid-cols-2 gap-3">
            <select
              value={form.eventType}
              onChange={(e) =>
                setForm({ ...form, eventType: e.target.value, packageName: EVENTS.find((x) => x.name === e.target.value)?.packages[0]?.name || "" })
              }
              className="border rounded-lg p-2.5 text-sm"
            >
              {activeEvents().map((e) => (
                <option key={e.slug} value={e.name}>
                  {e.name}
                </option>
              ))}
            </select>
            <select
              value={form.packageName}
              onChange={(e) => setForm({ ...form, packageName: e.target.value })}
              className="border rounded-lg p-2.5 text-sm"
            >
              {event?.packages.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <input
            value={form.title}
            maxLength={100}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Design name, e.g. Royal Blue Balloon Arch"
            className="w-full border rounded-lg p-2.5 text-sm"
          />
          <p className="text-xs text-gray-500">
            Customers booking {form.packageName} will see this photo and can choose it as their theme.
          </p>
          <button type="submit" disabled={saving} className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-2.5 rounded-lg text-sm font-medium disabled:opacity-60">
            {saving ? "Uploading..." : "Add design"}
          </button>
        </div>
      </form>

      {/* UPLOADED DESIGNS */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <p className="font-semibold text-gray-800">
            Your uploaded designs ({designs.length}) <span className="text-xs font-normal text-gray-500">+ {builtInCount} built-in designs</span>
          </p>
          <select value={filter} onChange={(e) => setFilter(e.target.value)} className="border rounded-lg p-2 text-sm">
            <option value="All">All events</option>
            {EVENTS.map((e) => (
              <option key={e.slug} value={e.name}>
                {e.name}
              </option>
            ))}
          </select>
        </div>

        {shown.length === 0 ? (
          <div className="bg-white rounded-2xl shadow p-10 text-center text-gray-400">
            No uploaded designs yet. Photos you add here appear on the website straight away.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {shown.map((d) => (
              <div key={d.id} className="bg-white rounded-2xl shadow overflow-hidden">
                <img src={designImage(d.file)} alt={d.title} className="w-full h-40 object-cover" />
                <div className="p-3 flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-gray-800">{d.title}</p>
                    <p className="text-xs text-gray-500">
                      {d.eventType} · {d.packageName || "No package (hidden)"}
                    </p>
                  </div>
                  <button onClick={() => remove(d)} className="text-gray-400 hover:text-red-500 p-1" aria-label={`Remove ${d.title}`}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
