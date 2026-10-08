import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { toast } from "../utils/toast";
import AuthLayout from "../components/AuthLayout";
import { API, saveLogin, logout } from "../api";

// ✅ Confirm email: after signing up, the customer types the 6-digit code we emailed them.
// This proves the email is really theirs (a typo like name1@gmail.com can't be used).
export default function VerifyEmail() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email;
  const from = location.state?.from; // e.g. was trying to book → continue booking after confirming
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(60); // seconds before "Send a new code" works

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  if (!email) return <Navigate to="/signup" replace />;

  const post = async (path, body) => {
    const res = await fetch(`${API}/users/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Something went wrong");
    return data;
  };

  const verify = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) return setError("Enter the 6-digit code from the email");
    setError("");
    setBusy(true);
    try {
      const data = await post("verify-email", { email, code });
      logout("admin");
      saveLogin("customer", data.token, data.user);
      toast.success("Email verified", `Welcome to Dhumal Decorator, ${data.user.name.split(" ")[0]}`);
      if (from?.from === "/book") navigate("/book", { state: from, replace: true });
      else navigate("/", { replace: true });
    } catch (err) {
      setError(err.message);
      setCode("");
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setError("");
    try {
      const data = await post("resend-code", { email });
      toast.success(data.message);
      setWait(60);
    } catch (err) {
      setError(err.message);
    }
  };

  const input = "w-full border p-3 rounded-lg outline-none focus:ring-2 focus:ring-purple-200";

  return (
    <AuthLayout image="wed-haldi-1.jpg" quote="One last step and you're ready to celebrate.">
      <h2 className="text-3xl text-purple-900 mb-1 text-center">Confirm your email</h2>
      <p className="text-sm text-gray-500 text-center mb-6">
        We sent a 6-digit code to <b className="text-ink">{email}</b>. Check your inbox (and Spam).
      </p>

      {error && <p className="bg-red-50 text-red-600 text-sm rounded-lg px-3 py-2 mb-4">{error}</p>}

      <form onSubmit={verify} className="space-y-4" noValidate>
        <input
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          placeholder="••••••"
          aria-label="6-digit code"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          className={`${input} text-center tracking-[0.5em] font-mono text-lg`}
        />
        <button type="submit" disabled={busy} className="btn-primary w-full justify-center disabled:opacity-60">
          {busy ? "Checking..." : "Confirm email"}
        </button>
        <button
          type="button"
          onClick={resend}
          disabled={wait > 0}
          className="w-full text-sm text-purple-700 hover:underline disabled:text-gray-400 disabled:no-underline"
        >
          {wait > 0 ? `Didn't get it? Send a new code in ${wait}s` : "Didn't get it? Send a new code"}
        </button>
      </form>

      <p className="text-sm text-center mt-4 text-gray-500">
        Wrong email?{" "}
        <Link to="/signup" className="text-purple-700">
          Sign up again with the right one
        </Link>
      </p>
    </AuthLayout>
  );
}
