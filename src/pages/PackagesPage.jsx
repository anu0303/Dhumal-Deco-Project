import Sidebar from "../components/Sidebar";
import Categories from "../components/Categories";

// ✅ All event types — click one to see its packages and design photos
export default function PackagesPage() {
  return (
    <div className="min-h-screen bg-ivory flex">
      <Sidebar active="packages" />

      <div className="flex-1 min-w-0 px-4 sm:px-8 pt-20 pb-10 lg:p-10 max-w-7xl">
        <p className="eyebrow">Events & Packages</p>
        <h1 className="text-3xl md:text-5xl text-purple-900 mt-2">What are you celebrating?</h1>
        <p className="text-ink/60 mt-3 mb-10 max-w-2xl">
          Pick an event to see its packages, prices and design photos. Every event also accepts custom theme requests.
        </p>

        <Categories showHeading={false} />
      </div>
    </div>
  );
}
