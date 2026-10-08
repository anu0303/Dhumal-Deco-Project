import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "../utils/toast";
import { Eye, EyeOff, Check, X } from "lucide-react";
import AuthLayout from "../components/AuthLayout";
import { passwordRules, validateEmail, validatePassword } from "../utils/validation";

import { API as BASE } from "../api";
const API = `${BASE}/users`;

// ✅ Forgot password: 1) enter email → 6-digit code arrives by email  2) enter code + new password
export default function ForgotPassword() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const post = async (path, body) => {
    const res = await fetch(`${API}/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);
    return data;
  };

  const sendCode = async (e) => {
    e?.preventDefault();
    const err = validateEmail(email);
    if (err) return setError(err);
    setError("");
    setBusy(true);
    try {
      const data = await post("forgot-password", { email: email.trim().toLowerCase() });
      toast.success(data.message);
      setStep(2);
    } catch (err) {
      setError(err.message || "Can't reach the server");
    } finally {
      setBusy(false);
    }
  };

  const reset = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) return setError("Enter the 6-digit code from the email");
    const pwErr = validatePassword(password);
    if (pwErr) return setError(pwErr);
    if (password !== confirm) return setError("Passwords do not match");
    setError("");
    setBusy(true);
    try {
      const data = await post("reset-password", { email: email.trim().toLowerCase(), code, password });
      toast.success(data.message);
      navigate("/login");
    } catch (err) {
      setError(err.message || "Can't reach the server");
    } finally {
      setBusy(false);
    }
  };

  const input = "w-full border p-3 rounded-lg outline-none focus:ring-2 focus:ring-purple-200";

  return (
    <AuthLayout image="bday-1st-1.jpg" quote="Every celebration deserves a beautiful setting.">
      <h2 className="text-3xl text-purple-900 mb-1 text-center">Forgot password?</h2>
      <p className="text-sm text-gray-500 text-center mb-6">
        {step === 1 ? "Enter your email and we'll send you a 6-digit code." : `We sent a code to ${email}. Check your inbox (and Spam).`}
      </p>

      {error && <p className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2 mb-4">{error}</p>}

      {step === 1 ? (
        <form onSubmit={sendCode} className="space-y-4" noValidate>
          <input
            type="email"
            placeholder="Email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value.replace(/\s/g, ""))}
            className={input}
          />
          <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-60">
            {busy ? "Sending..." : "Send code"}
          </button>
        </form>
      ) : (
        <form onSubmit={reset} className="space-y-4" noValidate>
          <input
            inputMode="numeric"
            placeholder="6-digit code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className={`${input} text-center tracking-[0.5em] font-mono text-lg`}
          />
          <div className="relative">
            <input
              type={show ? "text" : "password"}
              placeholder="New password"
              autoComplete="new-password"
              value={password}
              maxLength={64}
              onChange={(e) => setPassword(e.target.value)}
              className={`${input} pr-10`}
            />
            <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-3 text-gray-500" aria-label="Show password">
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {password && (
            <ul className="space-y-1">
              {passwordRules(password).map((r) => (
                <li key={r.label} className={`flex items-center gap-2 text-xs ${r.ok ? "text-green-600" : "text-gray-500"}`}>
                  {r.ok ? <Check size={14} /> : <X size={14} className="text-gray-400" />} {r.label}
                </li>
              ))}
            </ul>
          )}
          <input
            type={show ? "text" : "password"}
            placeholder="Confirm new password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className={input}
          />
          <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-60">
            {busy ? "Saving..." : "Change password"}
          </button>
          <button type="button" onClick={sendCode} disabled={busy} className="w-full text-sm text-purple-600 hover:underline">
            Didn't get it? Send a new code
          </button>
        </form>
      )}

      <p className="text-sm text-center mt-4">
        Remembered it?{" "}
        <Link to="/login" className="text-purple-600">
          Back to login
        </Link>
      </p>
    </AuthLayout>
  );
}
