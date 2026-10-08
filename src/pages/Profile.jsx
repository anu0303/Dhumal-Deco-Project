import { useState } from "react";
import Sidebar from "../components/Sidebar";
import { toast } from "../utils/toast";
import { API, authFetch } from "../api";
import { Pencil } from "lucide-react";

export default function Profile() {
  const storedUser = JSON.parse(localStorage.getItem("user"));

  const [user, setUser] = useState(storedUser);
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    name: user?.name || "",
    phone: user?.phone || "",
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: name === "phone" ? value.replace(/\D/g, "").slice(0, 10) : value,
    });
  };

  // ✅ Saved in the database, so the booking form always has the latest details
  const handleSave = async () => {
    if (!formData.name.trim() || !/^[6-9]\d{9}$/.test(formData.phone)) {
      toast.error("Enter your name and a valid 10-digit mobile number");
      return;
    }

    setSaving(true);
    try {
      const res = await authFetch(`${API}/users/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.message);

      localStorage.setItem("user", JSON.stringify(data.user));
      setUser(data.user);
      setEditMode(false);
      toast.success("Profile saved");
    } catch (err) {
      toast.error("Couldn't save your profile", err.message);
    } finally {
      setSaving(false);
    }
  };

  const Row = ({ label, children }) => (
    <div className="grid sm:grid-cols-[10rem_1fr] gap-1 sm:gap-4 py-4 border-b border-purple-50 last:border-0">
      <p className="text-sm text-ink/50">{label}</p>
      <div className="font-medium text-ink truncate">{children}</div>
    </div>
  );
  const input = "w-full border border-purple-100 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-purple-200";

  return (
    <div className="min-h-screen bg-ivory flex">
      <Sidebar active="profile" />

      <div className="flex-1 min-w-0 px-4 sm:px-8 pt-20 pb-10 lg:p-10">
        <div className="max-w-2xl">
          <p className="eyebrow">Account</p>
          <h1 className="text-3xl md:text-4xl text-purple-900 mt-2">My Profile</h1>
          <p className="text-ink/60 mt-2 mb-8">These details are filled in when you book. You can still change them for a single booking.</p>

          <div className="bg-white rounded-3xl shadow-soft overflow-hidden">
            {/* HEADER */}
            <div className="flex items-center gap-4 p-6 bg-purple-50/60 border-b border-purple-100">
              <span className="w-14 h-14 rounded-full bg-purple-700 text-white flex items-center justify-center text-xl font-semibold shrink-0">
                {user?.name?.charAt(0)}
              </span>
              <div className="min-w-0">
                <p className="font-display text-xl text-purple-900 truncate">{user?.name}</p>
                <p className="text-sm text-ink/50 truncate">{user?.email}</p>
              </div>
            </div>

            <div className="p-6">
              {!editMode ? (
                <>
                  <Row label="Full name">{user?.name}</Row>
                  <Row label="Email (your login)">{user?.email}</Row>
                  <Row label="Mobile number">
                    {user?.phone ? `+91 ${user.phone}` : <span className="text-pink-700">Not added yet</span>}
                  </Row>
                  <button onClick={() => setEditMode(true)} className="btn-primary w-full justify-center mt-6">
                    <Pencil size={16} /> Edit profile
                  </button>
                </>
              ) : (
                <div className="space-y-4">
                  <label className="block text-sm text-ink/70">
                    Full name
                    <input type="text" name="name" value={formData.name} onChange={handleChange} className={`${input} mt-1`} />
                  </label>
                  <label className="block text-sm text-ink/70">
                    Mobile number
                    <input
                      type="tel"
                      name="phone"
                      inputMode="numeric"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="10-digit mobile number"
                      className={`${input} mt-1`}
                    />
                  </label>
                  <label className="block text-sm text-ink/70">
                    Email
                    <input type="email" value={user?.email || ""} readOnly className={`${input} mt-1 bg-gray-50 text-ink/50`} />
                    <span className="text-xs text-ink/40">Email is your login ID and can't be changed.</span>
                  </label>
                  <div className="flex gap-3 pt-2">
                    <button
                      onClick={() => {
                        setEditMode(false);
                        setFormData({ name: user?.name || "", phone: user?.phone || "" });
                      }}
                      className="flex-1 border border-purple-200 rounded-full py-2.5 text-sm"
                    >
                      Cancel
                    </button>
                    <button onClick={handleSave} disabled={saving} className="flex-1 btn-primary justify-center disabled:opacity-60">
                      {saving ? "Saving..." : "Save changes"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
