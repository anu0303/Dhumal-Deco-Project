import { Link } from "react-router-dom";
import { designImage } from "../data/designImages";

// ✅ Two-column layout for Login / Signup: photo on the left, form on the right
export default function AuthLayout({ image = "wed-reception-2.jpg", quote, children }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-ivory">
      <div className="relative hidden lg:block">
        <img src={designImage(image)} alt="" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-purple-900/90 via-purple-900/30 to-purple-900/20" />
        <Link to="/" className="absolute top-8 left-8 flex items-center gap-3">
          <img src="/logo.png" alt="" className="w-11 h-11 object-contain rounded-full bg-white" />
          <span className="font-display text-2xl text-white">
            Dhumal<span className="text-gold-300">Deco</span>
          </span>
        </Link>
        <p className="absolute bottom-12 left-10 right-10 font-display text-4xl text-white leading-tight">
          {quote || "Every celebration deserves a beautiful setting."}
        </p>
      </div>

      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <Link to="/" className="lg:hidden flex items-center justify-center gap-3 mb-8">
            <img src="/logo.png" alt="" className="w-10 h-10 object-contain rounded-full bg-white shadow-sm" />
            <span className="font-display text-2xl text-purple-800">
              Dhumal<span className="text-gold-700">Deco</span>
            </span>
          </Link>
          <div className="bg-white p-8 rounded-3xl shadow-soft">{children}</div>
        </div>
      </div>
    </div>
  );
}
