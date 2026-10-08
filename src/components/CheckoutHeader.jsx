import { useNavigate } from "react-router-dom";
import { Lock, Check } from "lucide-react";

const STEPS = ["Booking", "Payment", "Confirmation"];

// Simple header used on checkout pages (like real payment pages: no menu, just progress)
export default function CheckoutHeader({ step }) {
  const navigate = useNavigate();

  return (
    <div className="bg-white border-b print:hidden">
      <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
        <div onClick={() => navigate("/")} className="flex items-center gap-3 cursor-pointer">
          <img src="/logo.png" alt="DhumalDeco" className="w-10 h-10 object-contain rounded-md" />
          <div>
            <p className="font-semibold text-gray-800 leading-tight">DhumalDeco</p>
            <p className="text-xs text-gray-400">Event Decoration</p>
          </div>
        </div>

        {/* PROGRESS */}
        <div className="hidden md:flex items-center gap-2 text-sm">
          {STEPS.map((s, i) => {
            const done = i < step;
            const active = i === step;
            return (
              <div key={s} className="flex items-center gap-2">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold ${
                    done
                      ? "bg-green-500 text-white"
                      : active
                      ? "bg-purple-600 text-white"
                      : "bg-gray-200 text-gray-500"
                  }`}
                >
                  {done ? <Check size={14} /> : i + 1}
                </span>
                <span className={active ? "text-gray-800 font-medium" : "text-gray-400"}>{s}</span>
                {i < STEPS.length - 1 && <span className="w-8 h-px bg-gray-300 mx-1" />}
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-1 text-xs text-green-700 bg-green-50 px-3 py-1.5 rounded-full">
          <Lock size={12} /> Secure checkout
        </div>
      </div>
    </div>
  );
}
