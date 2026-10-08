import { useState } from "react";
import { toast } from "../utils/toast";
import AuthLayout from "../components/AuthLayout";
import { API } from "../api";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Check, X } from "lucide-react";
import {
  passwordRules,
  validateName,
  validateEmail,
  validatePhone,
  validatePassword,
} from "../utils/validation";

export default function Signup() {
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });

  const [touched, setTouched] = useState({});
  const [serverErrors, setServerErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const rules = passwordRules(form.password);
  const strength = rules.filter((r) => r.ok).length;

  // Live errors (shown once a field has been visited)
  const errors = {
    name: validateName(form.name),
    email: validateEmail(form.email),
    phone: validatePhone(form.phone),
    password: validatePassword(form.password),
    confirmPassword: !form.confirmPassword
      ? "Please confirm your password"
      : form.confirmPassword !== form.password
      ? "Passwords do not match"
      : "",
  };

  const fieldError = (f) => serverErrors[f] || (touched[f] ? errors[f] : "");

  const update = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setServerErrors((e) => ({ ...e, [field]: "" }));
  };

  const blur = (field) => setTouched((t) => ({ ...t, [field]: true }));

  const getStrengthColor = () => {
    if (strength <= 2) return "bg-red-400";
    if (strength <= 4) return "bg-yellow-400";
    return "bg-green-500";
  };

  const inputClass = (f) =>
    `w-full border p-3 rounded-lg outline-none focus:ring-2 ${
      fieldError(f)
        ? "border-red-400 focus:ring-red-200"
        : touched[f] && !errors[f]
        ? "border-green-400 focus:ring-green-100"
        : "focus:ring-purple-200"
    }`;

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Show every error at once if the user clicks Sign Up early
    setTouched({ name: true, email: true, phone: true, password: true, confirmPassword: true });
    if (Object.values(errors).some(Boolean)) {
      toast.error("A few details need fixing", "Check the highlighted fields");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API}/users/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone,
          password: form.password,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        // ✅ Account created — now confirm the email with the 6-digit code (then they're logged in)
        toast.success("Check your inbox", "We've sent you a 6-digit code");
        navigate("/verify-email", { state: { email: data.email, from: location.state } });
      } else {
        setServerErrors(data.errors || {});
        toast.error(data.message || "Signup failed");
      }
    } catch (err) {
      console.error(err);
      toast.error("Something went wrong", "Please check your connection and try again");
    } finally {
      setSubmitting(false);
    }
  };

  const FieldError = ({ f }) =>
    fieldError(f) ? <p className="text-red-500 text-sm mt-1">{fieldError(f)}</p> : null;

  return (
    <AuthLayout image="bday-1st-1.jpg" quote="Every celebration deserves a beautiful setting.">

        <h2 className="text-3xl text-purple-900 mb-1 text-center">
          Create Account
        </h2>
        <p className="text-sm text-gray-500 text-center mb-6">
          Book decorations for your events with DhumalDeco
        </p>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>

          {/* NAME */}
          <div>
            <input
              type="text"
              placeholder="Full Name"
              autoComplete="name"
              value={form.name}
              maxLength={50}
              className={inputClass("name")}
              onChange={(e) => update("name", e.target.value.replace(/[^A-Za-z .'-]/g, ""))}
              onBlur={() => blur("name")}
            />
            <FieldError f="name" />
          </div>

          {/* EMAIL */}
          <div>
            <input
              type="email"
              placeholder="Email"
              autoComplete="email"
              value={form.email}
              className={inputClass("email")}
              onChange={(e) => update("email", e.target.value.replace(/\s/g, ""))}
              onBlur={() => blur("email")}
            />
            <FieldError f="email" />
          </div>

          {/* PHONE */}
          <div>
            <div className="flex">
              <span className="px-3 flex items-center border border-r-0 rounded-l-lg bg-gray-50 text-gray-500 text-sm">
                +91
              </span>
              <input
                type="tel"
                inputMode="numeric"
                placeholder="Mobile Number"
                autoComplete="tel-national"
                value={form.phone}
                className={`${inputClass("phone")} rounded-l-none`}
                onChange={(e) => update("phone", e.target.value.replace(/\D/g, "").slice(0, 10))}
                onBlur={() => blur("phone")}
              />
            </div>
            <FieldError f="phone" />
          </div>

          {/* PASSWORD */}
          <div>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                autoComplete="new-password"
                value={form.password}
                maxLength={64}
                className={`${inputClass("password")} pr-10`}
                onChange={(e) => update("password", e.target.value)}
                onBlur={() => blur("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3 text-gray-500"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {/* STRENGTH BAR */}
            <div className="h-2 mt-2 rounded bg-gray-200">
              <div
                className={`h-2 rounded transition-all ${getStrengthColor()}`}
                style={{ width: `${(strength / rules.length) * 100}%` }}
              ></div>
            </div>

            {/* RULES CHECKLIST */}
            {(form.password || touched.password) && (
              <ul className="mt-2 space-y-1">
                {rules.map((r) => (
                  <li
                    key={r.label}
                    className={`flex items-center gap-2 text-xs ${r.ok ? "text-green-600" : "text-gray-500"}`}
                  >
                    {r.ok ? <Check size={14} /> : <X size={14} className="text-gray-400" />}
                    {r.label}
                  </li>
                ))}
              </ul>
            )}
            {serverErrors.password && <FieldError f="password" />}
          </div>

          {/* CONFIRM PASSWORD */}
          <div>
            <div className="relative">
              <input
                type={showConfirm ? "text" : "password"}
                placeholder="Confirm Password"
                autoComplete="new-password"
                value={form.confirmPassword}
                className={`${inputClass("confirmPassword")} pr-10`}
                onChange={(e) => update("confirmPassword", e.target.value)}
                onBlur={() => blur("confirmPassword")}
                onPaste={(e) => e.preventDefault()}
              />
              <button
                type="button"
                onClick={() => setShowConfirm(!showConfirm)}
                className="absolute right-3 top-3 text-gray-500"
                aria-label={showConfirm ? "Hide password" : "Show password"}
              >
                {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {form.confirmPassword && !errors.confirmPassword ? (
              <p className="text-sm mt-1 text-green-600">Passwords match</p>
            ) : (
              <FieldError f="confirmPassword" />
            )}
          </div>

          {/* BUTTON */}
          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-full disabled:opacity-60"
          >
            {submitting && (
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            )}
            {submitting ? "Creating account..." : "Sign Up"}
          </button>

        </form>

        <p className="text-xs text-center text-gray-500 mt-4">
          By signing up you agree to our{" "}
          <Link to="/policy/terms" className="text-purple-600">Terms</Link>,{" "}
          <Link to="/policy/refund" className="text-purple-600">Refund Policy</Link> and{" "}
          <Link to="/policy/privacy" className="text-purple-600">Privacy Policy</Link>.
        </p>

        <p className="text-sm text-center mt-4">
          Already have an account?{" "}
          <Link to="/login" state={location.state} className="text-purple-600">
            Login
          </Link>
        </p>

    </AuthLayout>
  );
}
