import { Link } from "react-router-dom";
import SiteLayout from "../components/SiteLayout";

// ✅ Friendly page for a wrong or old link (instead of a blank screen)
export default function NotFound() {
  return (
    <SiteLayout topMenu>
      <main className="max-w-xl mx-auto px-6 py-24 text-center">
        <p className="font-display text-7xl text-purple-200">404</p>
        <h1 className="text-3xl md:text-4xl text-purple-900 mt-4">This page isn't here</h1>
        <p className="text-ink/60 mt-3">The link may be old or mistyped. Let's get you back to the celebrations.</p>
        <div className="flex flex-wrap justify-center gap-3 mt-8">
          <Link to="/" className="btn-primary">
            Go to home
          </Link>
          <Link to="/packages" className="btn-outline">
            See all packages
          </Link>
        </div>
      </main>
    </SiteLayout>
  );
}
