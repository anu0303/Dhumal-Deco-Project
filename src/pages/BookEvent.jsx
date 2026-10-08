import { Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import Sidebar from "../components/Sidebar";
import { toast } from "../utils/toast";
import { activeEvents, findEvent, packageLabel, formatRupees, fullPackageNames, isFullPackage, TIME_SLOTS, timeLabel } from "../data/events";
import { designImage, shownDesigns, allEventDesigns, useUploadedDesigns } from "../data/designImages";
import DatePicker from "../components/DatePicker";
import { API, authFetch } from "../api";
import { advanceAmount, ADVANCE_PERCENT, UPI_LIMIT, upiPartsFor } from "../data/paymentRules";

import {
  CheckCircle2,
  Smartphone,
  Banknote,
  PenLine,
  ImagePlus,
  X,
  Check,
} from "lucide-react";

const CUSTOM = "__custom__"; // value of the "custom theme" package choice
const MAX_PHOTOS = 3;
const MAX_PHOTO_MB = 5;

// Earliest date that can be booked = tomorrow (local date, not UTC)
const minDate = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// Grid of theme photos to choose from (click again to un-select)
function DesignGrid({ designs, selected, onPick, small = false }) {
  return (
    <div className={small ? "flex gap-3 overflow-x-auto pb-1" : "grid grid-cols-2 sm:grid-cols-3 gap-3"}>
      {designs.map((d) => {
        const picked = selected === d.file;
        return (
          <button
            type="button"
            key={d.file}
            onClick={() => onPick(picked ? "" : d.file)}
            className={`relative rounded-xl overflow-hidden border-2 text-left bg-white ${small ? "w-32 shrink-0" : ""} ${
              picked ? "border-purple-600 ring-2 ring-purple-200" : "border-transparent hover:border-purple-300"
            }`}
          >
            <img src={designImage(d.file)} alt={d.title} className={`w-full object-cover ${small ? "h-20" : "h-28"}`} />
            <p className={`${small ? "text-[11px] p-1.5" : "text-xs p-2"} text-gray-700 leading-tight`}>{d.title}</p>
            {d.tag && !small && <p className="text-[10px] px-2 pb-2 -mt-1 text-gray-400">{d.tag}</p>}
            {picked && <CheckCircle2 size={small ? 18 : 20} className="absolute top-1.5 right-1.5 text-white bg-purple-600 rounded-full" />}
          </button>
        );
      })}
    </div>
  );
}

export default function BookEvent() {
  const location = useLocation();
  const navigate = useNavigate();
  const incoming = location.state || {};

  const user = JSON.parse(localStorage.getItem("user")); // logged-in customer

  // Came from a package page (e.g. Birthday → "Book this design")? The event is fixed.
  const lockedEvent = findEvent(incoming.eventType);
  const startPackage = lockedEvent?.packages.find((p) => p.name === incoming.packageName);

  const hasPhone = /^[6-9]\d{9}$/.test(user?.phone || "");

  // Wedding: several functions in one booking. Came from "Book this design" → that function is pre-selected.
  const startMulti = !!lockedEvent?.multi && !incoming.custom;

  const emptyForm = {
    // Contact person for the event — filled from the account, but can be changed (or booked for someone else)
    forOther: false,
    name: user?.name || "",
    contact: user?.phone || "",
    eventType: lockedEvent?.name || "",
    date: "",
    time: "", // event start time "HH:MM"
    venue: "",
    guests: "",
    package: incoming.custom ? CUSTOM : startPackage && !startMulti ? packageLabel(startPackage) : "",
    design: startPackage && !startMulti ? incoming.design || "" : "",
    // [{ name, date, design }]
    parts: !startMulti
      ? []
      : incoming.fullPackage
      ? fullPackageNames(lockedEvent).map((n) => ({ name: n, date: "", time: "", design: "" }))
      : startPackage
      ? [{ name: startPackage.name, date: "", time: "", design: incoming.design || "" }]
      : [],
    paymentMethod: "UPI",
    themeDescription: "",
    themeColours: "",
    themeBudget: "",
  };

  const [formData, setFormData] = useState(emptyForm);
  const [photos, setPhotos] = useState([]); // [{ file, url }]
  const [submitting, setSubmitting] = useState(false);

  const currentEvent = findEvent(formData.eventType);
  const packages = currentEvent?.packages || [];
  const isCustom = formData.package === CUSTOM;
  const isMulti = !!currentEvent?.multi && !isCustom;
  const selectedPkg = isMulti ? null : packages.find((p) => packageLabel(p) === formData.package);
  // Chosen functions, in the order of the wedding (engagement → haldi → … → reception)
  const chosenParts = isMulti
    ? packages
        .filter((p) => formData.parts.some((x) => x.name === p.name))
        .map((p) => ({ pkg: p, ...formData.parts.find((x) => x.name === p.name) }))
    : [];
  // Decorator's work for this event: built-in photos + photos the admin uploaded
  const uploaded = useUploadedDesigns(currentEvent?.name);
  const eventDesigns = allEventDesigns(currentEvent, uploaded);
  const designsFor = (pkg) => eventDesigns.filter((d) => d.packageName === pkg.name);
  const functionDesigns = designsFor; // wedding function: only that function's themes
  const fullPackage = isMulti && chosenParts.length > 0 && isFullPackage(currentEvent, formData.parts.map((p) => p.name));

  // 📅 Fully booked dates → crossed out in the calendar
  const [fullDates, setFullDates] = useState([]);
  useEffect(() => {
    fetch(`${API}/bookings/availability`)
      .then((r) => r.json())
      .then((d) => Array.isArray(d.full) && setFullDates(d.full))
      .catch(() => {});
  }, []);

  // Free the preview URLs when the page closes
  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const set = (field, value) => setFormData((f) => ({ ...f, [field]: value }));

  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === "eventType") {
      // Changing the event clears the old event's package and design
      setFormData({ ...formData, eventType: value, package: "", design: "", parts: [] });
      return;
    }
    if (name === "contact") {
      set("contact", value.replace(/\D/g, "").slice(0, 10));
      return;
    }
    if (name === "name") {
      set("name", value.replace(/[^a-zA-Z .'-]/g, "").slice(0, 60));
      return;
    }
    set(name, value);
  };

  // "Booking for" Myself / Someone else
  const bookFor = (other) =>
    setFormData((f) => ({
      ...f,
      forOther: other,
      name: other ? "" : user?.name || "",
      contact: other ? "" : user?.phone || "",
    }));

  // Changing the package clears the theme — each package has its own themes
  const choosePackage = (label) => setFormData((f) => ({ ...f, package: label, design: "" }));

  // ---- Wedding functions ----
  const setPart = (name, field, value) =>
    setFormData((f) => ({ ...f, parts: f.parts.map((x) => (x.name === name ? { ...x, [field]: value } : x)) }));

  // Tick / untick a function. Only one of a group (e.g. Ring Ceremony OR Sakharpuda).
  const togglePart = (p) =>
    setFormData((f) => {
      if (f.parts.some((x) => x.name === p.name)) return { ...f, parts: f.parts.filter((x) => x.name !== p.name) };
      const sameGroup = (x) => p.group && packages.find((y) => y.name === x.name)?.group === p.group;
      return { ...f, package: "", parts: [...f.parts.filter((x) => !sameGroup(x)), { name: p.name, date: "", time: "", design: "" }] };
    });

  // Select every function (keeps a chosen engagement / wedding style if there is one)
  const selectFullPackage = () =>
    setFormData((f) => {
      const current = f.parts.map((x) => x.name);
      const names = fullPackageNames(currentEvent).map((n) => {
        const group = packages.find((p) => p.name === n).group;
        return (group && current.find((c) => packages.find((p) => p.name === c)?.group === group)) || n;
      });
      return {
        ...f,
        package: "",
        parts: names.map((n) => f.parts.find((x) => x.name === n) || { name: n, date: "", time: "", design: "" }),
      };
    });

  const addPhotos = (fileList) => {
    const incomingFiles = Array.from(fileList || []);
    const ok = [];
    for (const file of incomingFiles) {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
        toast.error(`${file.name}: only JPG, PNG or WEBP photos`);
        continue;
      }
      if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
        toast.error(`${file.name} is bigger than ${MAX_PHOTO_MB} MB`);
        continue;
      }
      ok.push({ file, url: URL.createObjectURL(file) });
    }
    setPhotos((prev) => {
      const next = [...prev, ...ok];
      if (next.length > MAX_PHOTOS) toast.info(`You can add up to ${MAX_PHOTOS} photos`);
      next.slice(MAX_PHOTOS).forEach((p) => URL.revokeObjectURL(p.url));
      return next.slice(0, MAX_PHOTOS);
    });
  };

  const removePhoto = (i) =>
    setPhotos((prev) => {
      URL.revokeObjectURL(prev[i].url);
      return prev.filter((_, j) => j !== i);
    });

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.eventType || !formData.venue || !formData.guests || (!isMulti && (!formData.date || !formData.package))) {
      toast.error("Please fill in all the fields");
      return;
    }
    if (isMulti) {
      if (!chosenParts.length) {
        toast.error("Please choose at least one function");
        return;
      }
      const noDate = chosenParts.find((p) => !p.date);
      if (noDate) {
        toast.error(`Please choose the date for ${noDate.pkg.name}`);
        return;
      }
      const noTime = chosenParts.find((p) => !p.time);
      if (noTime) {
        toast.error(`Please choose the time for ${noTime.pkg.name}`);
        return;
      }
    } else if (!formData.time) {
      toast.error("Please choose the event time");
      return;
    }
    if (formData.name.trim().length < 2) {
      toast.error(formData.forOther ? "Please enter the name of the person you're booking for" : "Please enter your name");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(formData.contact)) {
      toast.error("Please enter a valid 10-digit mobile number");
      return;
    }
    if (isCustom && formData.themeDescription.trim().length < 20) {
      toast.error("Please describe your theme in a little more detail (at least 20 characters)");
      return;
    }

    setSubmitting(true);

    try {
      let res;
      if (isCustom) {
        // Custom theme: send as a form so the reference photos can be uploaded
        const fd = new FormData();
        fd.append("custom", "true");
        fd.append("name", formData.name.trim());
        ["contact", "eventType", "date", "time", "venue", "guests", "paymentMethod", "themeDescription", "themeColours", "themeBudget"].forEach((k) =>
          fd.append(k, formData[k])
        );
        photos.forEach((p) => fd.append("references", p.file));
        res = await authFetch(`${API}/bookings`, { method: "POST", body: fd });
      } else {
        res = await authFetch(`${API}/bookings`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formData.name.trim(),
            contact: formData.contact,
            eventType: formData.eventType,
            date: formData.date,
            time: isMulti ? undefined : formData.time,
            venue: formData.venue,
            guests: formData.guests,
            package: isMulti ? undefined : formData.package,
            design: isMulti ? null : formData.design || null,
            parts: isMulti ? chosenParts.map((p) => ({ name: p.name, date: p.date, time: p.time, design: p.design || null })) : undefined,
            paymentMethod: formData.paymentMethod,
          }),
        });
      }

      const data = await res.json();

      if (res.ok) {
        // Remember the phone for next time (older accounts didn't have one)
        if (!hasPhone && !formData.forOther) {
          localStorage.setItem("user", JSON.stringify({ ...user, phone: formData.contact }));
        }

        if (isCustom) {
          toast.success("Request sent", "You'll get a price quote by email");
          navigate("/payments");
        } else if (formData.paymentMethod === "UPI") {
          toast.success("Booking created", "Complete the UPI payment to confirm it");
          navigate(`/checkout/${data.id}`);
        } else {
          toast.success("Booking confirmed", "You'll pay Dhumal Decorator in cash");
          navigate("/payments");
        }
      } else {
        toast.error(data.message || "Something went wrong");
      }
    } catch (error) {
      console.error(error);
      toast.error("Something went wrong", "Please check your connection and try again");
    } finally {
      setSubmitting(false);
    }
  };

  // Plain labelled fields (label above the box, like real booking forms)
  const labelCls = "block text-sm font-medium text-gray-700 mb-1.5";
  const fieldCls = "w-full border border-gray-300 px-3.5 py-3 rounded-lg outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100";
  const lockedInput = "w-full border border-gray-200 px-3.5 py-3 rounded-lg bg-gray-50 text-gray-600 cursor-not-allowed";
  const price = isMulti ? chosenParts.reduce((sum, p) => sum + p.pkg.price, 0) || undefined : selectedPkg?.price;
  const advance = price ? advanceAmount(price) : 0;
  const advanceParts = upiPartsFor(advance);

  return (
    <div className="min-h-screen bg-ivory flex">
      <Sidebar active="book" />

      <div className="flex-1 min-w-0 px-4 sm:px-8 pt-20 pb-10 lg:p-10">
        <div className="max-w-3xl mx-auto">
          <form onSubmit={handleSubmit}>
            <div className="bg-white p-5 sm:p-8 rounded-2xl shadow">

              <h2 className="text-2xl font-semibold mb-2">
                Book Your Event
              </h2>

              <p className="text-gray-500 mb-6">
                {lockedEvent
                  ? `Book your ${lockedEvent.name} decoration`
                  : "Fill out the form to request your event decoration booking"}
              </p>

              {/* STEP 1: CONTACT PERSON — filled from the account, can be changed, or booked for someone else */}
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <p className="text-sm font-semibold text-gray-700">1. {formData.forOther ? "Who is the booking for?" : "Your details"}</p>
                <div className="flex bg-gray-100 rounded-full p-1 text-sm" role="group" aria-label="Booking for">
                  {[
                    [false, "For myself"],
                    [true, "For someone else"],
                  ].map(([other, label]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => bookFor(other)}
                      className={`px-4 py-1.5 rounded-full transition ${
                        formData.forOther === other ? "bg-white shadow text-purple-800 font-medium" : "text-gray-500 hover:text-purple-700"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-x-5 gap-y-4 mb-2">
                {/* For myself → name / phone / email come from the account and can't be changed here (My Profile changes them).
                    For someone else → type their name and number. */}
                <label className="block">
                  <span className={labelCls}>{formData.forOther ? "Their name" : "Name"}</span>
                  {formData.forOther ? (
                    <input type="text" name="name" value={formData.name} onChange={handleChange} placeholder="Full name" className={fieldCls} required />
                  ) : (
                    <input type="text" value={formData.name} readOnly className={lockedInput} />
                  )}
                </label>

                <label className="block">
                  <span className={labelCls}>{formData.forOther ? "Their mobile number" : "Mobile number"}</span>
                  {formData.forOther || !hasPhone ? (
                    <input
                      type="tel"
                      name="contact"
                      inputMode="numeric"
                      placeholder="10-digit number"
                      value={formData.contact}
                      onChange={handleChange}
                      className={fieldCls}
                      required
                    />
                  ) : (
                    <input type="text" value={formData.contact} readOnly className={lockedInput} />
                  )}
                </label>

                <label className="block sm:col-span-2">
                  <span className={labelCls}>Email</span>
                  <input type="email" value={user?.email || ""} readOnly className={lockedInput} />
                </label>
              </div>
              <p className="text-xs text-gray-400 mb-7">
                {formData.forOther
                  ? "Dhumal Decorator will call this person about the event. Confirmations and receipts still come to your email."
                  : "Taken from your account. To change them, go to My Profile — or choose “For someone else” to book for another person."}
              </p>

              {/* STEP 2: EVENT DETAILS */}
              <p className="text-sm font-semibold text-gray-700 mb-3">2. Event details</p>
              <div className="grid sm:grid-cols-2 gap-x-5 gap-y-4">
                <label className="block">
                  <span className={labelCls}>Event</span>
                  {lockedEvent ? (
                    <input type="text" value={lockedEvent.name} readOnly className={lockedInput} />
                  ) : (
                    <select name="eventType" value={formData.eventType} onChange={handleChange} className={`${fieldCls} bg-white`} required>
                      <option value="">Choose an event</option>
                      {activeEvents().map((ev) => (
                        <option key={ev.slug} value={ev.name}>
                          {ev.name}
                        </option>
                      ))}
                    </select>
                  )}
                </label>

                <div>
                  <span className={labelCls}>Date</span>
                  {isMulti ? (
                    <p className="border border-dashed rounded-lg px-3 py-3 text-sm text-gray-500">Choose a date for each function below</p>
                  ) : (
                    <DatePicker
                      value={formData.date}
                      onChange={(iso) => set("date", iso)}
                      min={minDate()}
                      full={fullDates}
                      ariaLabel="Event date"
                      placeholder="DD/MM/YYYY"
                    />
                  )}
                </div>

                <label className="block">
                  <span className={labelCls}>Start time</span>
                  {isMulti ? (
                    <p className="border border-dashed rounded-lg px-3 py-3 text-sm text-gray-500">Choose a time for each function below</p>
                  ) : (
                    <select name="time" value={formData.time} onChange={handleChange} className={`${fieldCls} bg-white ${formData.time ? "" : "text-gray-400"}`} required>
                      <option value="">When does the event start?</option>
                      {TIME_SLOTS.map((t) => (
                        <option key={t} value={t}>
                          {timeLabel(t)}
                        </option>
                      ))}
                    </select>
                  )}
                </label>

                <label className="block">
                  <span className={labelCls}>Number of guests</span>
                  <input type="number" name="guests" min="1" placeholder="e.g. 150" value={formData.guests} onChange={handleChange} className={fieldCls} required />
                </label>

                <label className="block sm:col-span-2">
                  <span className={labelCls}>Venue</span>
                  <input type="text" name="venue" placeholder="Hall, home or place, with area" value={formData.venue} onChange={handleChange} className={fieldCls} required />
                </label>
              </div>

              {/* STEP 3: PACKAGE + DESIGN */}
              <p className="text-sm font-semibold text-gray-700 mt-7 mb-3">
                3. {currentEvent?.multi ? `Choose your ${currentEvent.name.toLowerCase()} functions` : currentEvent ? `Choose your ${currentEvent.name} package` : "Package"}
              </p>

              {currentEvent?.multi && (
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3 bg-gold-100/60 border border-gold-300 rounded-xl px-4 py-3">
                  <p className="text-sm text-gray-600">
                    Book just one function (e.g. only Haldi), a few, or the whole wedding. Each function gets its own date and design.
                  </p>
                  <button
                    type="button"
                    onClick={selectFullPackage}
                    className={`text-sm px-4 py-2 rounded-full font-medium whitespace-nowrap ${
                      fullPackage ? "bg-purple-700 text-white" : "border border-purple-600 text-purple-700 hover:bg-purple-50"
                    }`}
                  >
                    {fullPackage ? "Full wedding package" : "Select full wedding package"}
                  </button>
                </div>
              )}

              {!currentEvent ? (
                <div className="border border-dashed rounded-lg p-4 text-sm text-gray-400 text-center">
                  Choose an event type first to see its packages
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-3">
                  {packages.map((p) => {
                    const label = packageLabel(p);
                    const selected = isMulti ? formData.parts.some((x) => x.name === p.name) : formData.package === label;
                    const photos = shownDesigns(p);
                    const thumb = photos[0] && designImage(photos[0].file);
                    return (
                      <button
                        type="button"
                        key={p.name}
                        onClick={() => (currentEvent.multi ? togglePart(p) : choosePackage(label))}
                        className={`text-left flex gap-3 border rounded-xl p-3 transition relative ${
                          selected ? "border-purple-500 bg-purple-50 ring-2 ring-purple-200" : "hover:border-purple-300"
                        }`}
                      >
                        {thumb ? (
                          <img src={thumb} alt="" className="w-16 h-16 rounded-lg object-cover shrink-0" />
                        ) : (
                          <div className="w-16 h-16 rounded-lg bg-gray-100 shrink-0" />
                        )}
                        <div className="pr-5">
                          <p className="font-medium text-gray-800">{p.name}</p>
                          {currentEvent.multi && p.group && packages.filter((x) => x.group === p.group).length > 1 && (
                            <p className="text-[11px] uppercase tracking-wide text-gray-400">{p.group} · choose one</p>
                          )}
                          <p className="text-purple-600 font-semibold">{formatRupees(p.price)}</p>
                          <p className="text-xs text-gray-500">
                            {photos.length ? `${photos.length} design${photos.length > 1 ? "s" : ""}` : p.desc}
                          </p>
                        </div>
                        {currentEvent.multi ? (
                          <span
                            className={`absolute top-3 right-3 w-5 h-5 rounded border flex items-center justify-center ${
                              selected ? "bg-purple-600 border-purple-600 text-white" : "border-gray-300 bg-white"
                            }`}
                          >
                            {selected && <Check size={14} />}
                          </span>
                        ) : (
                          selected && <CheckCircle2 size={18} className="absolute top-3 right-3 text-purple-600" />
                        )}
                      </button>
                    );
                  })}

                  {/* CUSTOM THEME CARD */}
                  <button
                    type="button"
                    onClick={() => choosePackage(CUSTOM)}
                    className={`text-left flex gap-3 border border-dashed rounded-xl p-3 transition relative ${
                      isCustom ? "border-purple-500 bg-purple-50 ring-2 ring-purple-200" : "hover:border-purple-300"
                    }`}
                  >
                    <div className="relative w-16 h-16 shrink-0">
                      <img src={designImage("wed-mehendi-1.jpg")} alt="" className="w-16 h-16 rounded-lg object-cover" />
                      <span className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-white border border-purple-100 shadow text-purple-800 flex items-center justify-center">
                        <PenLine size={14} />
                      </span>
                    </div>
                    <div className="pr-5">
                      <p className="font-medium text-gray-800">My own theme</p>
                      <p className="text-purple-600 font-semibold">Price on quote</p>
                      <p className="text-xs text-gray-500">Describe your idea, get a quote</p>
                    </div>
                    {isCustom && <CheckCircle2 size={18} className="absolute top-3 right-3 text-purple-600" />}
                  </button>
                </div>
              )}

              {/* DESIGN PICKER: only the themes of the chosen package (e.g. 21st Birthday themes) */}
              {!isMulti && selectedPkg && designsFor(selectedPkg).length > 0 && (
                <div className="mt-5">
                  <p className="text-sm font-medium text-gray-700 mb-1">{selectedPkg.name} themes by Dhumal Decorator</p>
                  <p className="text-xs text-gray-500 mb-2">
                    Pick the theme you like — or choose "My own theme" above to describe your own idea.
                  </p>
                  <DesignGrid designs={designsFor(selectedPkg)} selected={formData.design} onPick={(f) => set("design", f)} />
                  {!formData.design && (
                    <p className="text-xs text-gray-400 mt-2">No theme picked? That's fine — Dhumal Decorator will suggest one.</p>
                  )}
                </div>
              )}

              {/* WEDDING: date + design for every chosen function */}
              {isMulti && chosenParts.length > 0 && (
                <div className="mt-5 space-y-4">
                  <p className="text-sm text-gray-600">
                    {fullPackage ? "Full wedding package" : `${chosenParts.length} function${chosenParts.length > 1 ? "s" : ""} selected`} — choose
                    the date, time and design for each:
                  </p>
                  {chosenParts.map((part, i) => (
                    <div key={part.name} className="border rounded-xl p-4 bg-purple-50/30">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="font-medium text-gray-800">
                            {i + 1}. {part.pkg.name}
                          </p>
                          <p className="text-sm text-purple-600 font-semibold">{formatRupees(part.pkg.price)}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-44">
                            <DatePicker
                              compact
                              value={part.date}
                              onChange={(iso) => setPart(part.name, "date", iso)}
                              min={minDate()}
                              full={fullDates}
                              ariaLabel={`Date for ${part.pkg.name}`}
                            />
                          </div>
                          <select
                            value={part.time || ""}
                            onChange={(e) => setPart(part.name, "time", e.target.value)}
                            aria-label={`Time for ${part.pkg.name}`}
                            className={`border rounded-lg px-2 py-2 text-sm bg-white ${part.time ? "" : "border-orange-300 text-gray-400"}`}
                          >
                            <option value="">Time</option>
                            {TIME_SLOTS.map((t) => (
                              <option key={t} value={t}>
                                {timeLabel(t)}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => togglePart(part.pkg)}
                            className="p-2 text-gray-400 hover:text-red-500"
                            aria-label={`Remove ${part.pkg.name}`}
                          >
                            <X size={16} />
                          </button>
                        </div>
                      </div>

                      {functionDesigns(part.pkg).length > 0 && (
                        <div className="mt-3">
                          <DesignGrid
                            small
                            designs={functionDesigns(part.pkg)}
                            selected={part.design}
                            onPick={(f) => setPart(part.name, "design", f)}
                          />
                        </div>
                      )}
                    </div>
                  ))}

                  <div className="flex justify-between items-center border-t pt-3 font-semibold text-gray-800">
                    <span>Total for {chosenParts.length} function{chosenParts.length > 1 ? "s" : ""}</span>
                    <span className="text-lg text-purple-700">{formatRupees(price)}</span>
                  </div>
                </div>
              )}

              {/* CUSTOM THEME DETAILS */}
              {isCustom && (
                <div className="mt-4 bg-ivory border border-gold-300/60 rounded-xl p-4 space-y-3">
                  <p className="text-sm text-gray-600">
                    Tell us about your dream decoration. Dhumal Decorator will send a price quote to your email and it will appear in My Payments.
                  </p>
                  <div>
                    <textarea
                      name="themeDescription"
                      rows={4}
                      maxLength={1000}
                      value={formData.themeDescription}
                      onChange={handleChange}
                      placeholder="e.g. Pink and white flower stage with a balloon arch at the entrance and fairy lights on the back wall"
                      className="w-full border rounded-lg p-3 text-sm bg-white"
                    />
                    <p className="text-xs text-gray-400 text-right">{formData.themeDescription.length}/1000</p>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input
                      name="themeColours"
                      maxLength={100}
                      value={formData.themeColours}
                      onChange={handleChange}
                      placeholder="Colours (e.g. maroon & gold)"
                      className="border rounded-lg p-3 text-sm bg-white"
                    />
                    <input
                      name="themeBudget"
                      type="number"
                      min="0"
                      value={formData.themeBudget}
                      onChange={handleChange}
                      placeholder="Your budget in ₹ (optional)"
                      className="border rounded-lg p-3 text-sm bg-white"
                    />
                  </div>

                  <div>
                    <p className="text-sm text-gray-600 mb-2">Reference photos (optional, up to {MAX_PHOTOS})</p>
                    <div className="flex gap-3 flex-wrap">
                      {photos.map((p, i) => (
                        <div key={p.url} className="relative">
                          <img src={p.url} alt="" className="w-24 h-24 object-cover rounded-lg" />
                          <button
                            type="button"
                            onClick={() => removePhoto(i)}
                            className="absolute -top-2 -right-2 bg-white shadow rounded-full p-0.5"
                            aria-label="Remove photo"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                      {photos.length < MAX_PHOTOS && (
                        <label className="w-24 h-24 border-2 border-dashed rounded-lg flex flex-col items-center justify-center text-gray-400 text-xs cursor-pointer hover:border-pink-400 bg-white">
                          <ImagePlus size={20} />
                          Add photo
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              addPhotos(e.target.files);
                              e.target.value = "";
                            }}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 4: PAYMENT */}
              <p className="text-sm font-semibold text-gray-700 mt-6 mb-3">4. Payment</p>
              <div className="grid sm:grid-cols-2 gap-4">
                {[
                  {
                    value: "UPI",
                    icon: <Smartphone size={20} />,
                    title: "Pay by UPI",
                    desc: isCustom
                      ? `${ADVANCE_PERCENT}% advance after you accept the quote, rest after the event`
                      : price && price <= UPI_LIMIT
                      ? `Pay the full ${formatRupees(price)} now, or ${formatRupees(advance)} advance now + ${formatRupees(price - advance)} after the event — you choose at checkout`
                      : price
                      ? `${formatRupees(advance)} advance now, ${formatRupees(price - advance)} after the event${
                          advanceParts > 1
                            ? ` · UPI allows ${formatRupees(UPI_LIMIT)} per payment, so the advance is paid in ${advanceParts} parts`
                            : ""
                        }`
                      : `${ADVANCE_PERCENT}% advance now, rest after the event`,
                  },
                  {
                    value: "Cash",
                    icon: <Banknote size={20} />,
                    title: "Cash",
                    desc: "Pay Dhumal Decorator in person — nothing to pay online",
                  },
                ].map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex gap-3 items-start border rounded-xl p-4 cursor-pointer transition ${
                      formData.paymentMethod === opt.value
                        ? "border-purple-500 bg-purple-50"
                        : "hover:border-purple-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={opt.value}
                      checked={formData.paymentMethod === opt.value}
                      onChange={handleChange}
                      className="mt-1 accent-purple-600"
                    />
                    <div>
                      <div className="flex items-center gap-2 font-medium text-gray-800">
                        <span className="text-purple-600">{opt.icon}</span>
                        {opt.title}
                      </div>
                      <p className="text-xs text-gray-500 mt-1">{opt.desc}</p>
                    </div>
                  </label>
                ))}
              </div>

              {/* BUTTONS */}
              <div className="flex gap-4 mt-6">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 bg-purple-700 hover:bg-purple-800 text-white py-3 rounded-lg font-medium disabled:opacity-60"
                >
                  {submitting
                    ? "Sending..."
                    : isCustom
                    ? "Send theme request"
                    : formData.paymentMethod === "UPI"
                    ? price && price <= UPI_LIMIT
                      ? "Book & continue to payment"
                      : advanceParts > 1
                      ? `Book & Pay advance (part 1: ${formatRupees(Math.min(advance, UPI_LIMIT))})`
                      : `Book & Pay ${price ? formatRupees(advance) : ""} advance`
                    : "Confirm Booking"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFormData(emptyForm);
                    photos.forEach((p) => URL.revokeObjectURL(p.url));
                    setPhotos([]);
                  }}
                  className="px-6 border rounded-lg"
                >
                  Clear
                </button>
              </div>

            </div>
          </form>

          <div className="mt-6 bg-purple-50 text-purple-800 p-4 rounded-xl text-sm">
            <b>Note:</b> Booking confirmations, quotes and payment receipts are sent to your email ({user?.email}).
            {" "}By booking you agree to our{" "}
            <Link to="/policy/refund" className="underline">
              Cancellation & Refund Policy
            </Link>
            .
          </div>

        </div>
      </div>
    </div>
  );
}
