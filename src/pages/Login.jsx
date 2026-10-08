import { useState } from "react";
import { toast } from "../utils/toast";
import AuthLayout from "../components/AuthLayout";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { validateEmail } from "../utils/validation";
import { API, saveLogin, logout } from "../api";

export default function Login() {
  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [touched, setTouched] = useState({});
  const [serverError, setServerError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  const errors = {
    email: validateEmail(form.email),
    password: form.password ? "" : "Password is required",
  };

  const update = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setServerError("");
  };

  const inputClass = (f) =>
    `w-full border p-3 rounded-lg outline-none focus:ring-2 ${
      touched[f] && errors[f] ? "border-red-400 focus:ring-red-200" : "focus:ring-purple-200"
    }`;

  const handleSubmit = async (e) => {
    e.preventDefault();

    setTouched({ email: true, password: true });
    if (errors.email || errors.password) return;

    setSubmitting(true);
    try {
      const res = await fetch(`${API}/users/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: form.email.trim().toLowerCase(),
          password: form.password,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        // One login page for everyone: the admin goes to the admin panel, customers to the website
        if (data.role === "admin") {
          logout("customer");
          saveLogin("admin", data.token, data.user);
          toast.success("Welcome back", "You're signed in to the admin panel");
          navigate("/admin");
          return;
        }
        logout("admin");
        saveLogin("customer", data.token, data.user);
        toast.success(`Welcome back, ${data.user.name.split(" ")[0]}`, "You're signed in");

        // Came from "Book this design"? Continue to booking with the same choice
        if (location.state?.from === "/book") {
          navigate("/book", { state: location.state });
        } else {
          navigate("/");
        }
      } else if (data.needsVerification) {
        // Signed up but never entered the email code → confirm it now
        toast.info(data.message);
        navigate("/verify-email", { state: { email: data.email, from: location.state } });
      } else {
        // e.g. "Incorrect email or password. 3 attempts left." or a lockout message
        setServerError(data.message || "Incorrect email or password");
        setForm((f) => ({ ...f, password: "" }));
        setTouched((t) => ({ ...t, password: false }));
      }
    } catch (err) {
      console.error(err);
      setServerError("Can't reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout image="wed-reception-2.jpg" quote="Welcome back — your celebrations are waiting.">

        <h2 className="text-3xl text-purple-900 mb-1 text-center">
          Login
        </h2>
        <p className="text-sm text-gray-500 text-center mb-6">
          Welcome back to DhumalDeco
        </p>

        {serverError && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-600 text-sm px-4 py-3 rounded-lg">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>

          <div>
            <input
              type="email"
              placeholder="Email"
              autoComplete="email"
              value={form.email}
              className={inputClass("email")}
              onChange={(e) => update("email", e.target.value.replace(/\s/g, ""))}
              onBlur={() => setTouched((t) => ({ ...t, email: true }))}
            />
            {touched.email && errors.email && (
              <p className="text-red-500 text-sm mt-1">{errors.email}</p>
            )}
          </div>

          {/* PASSWORD WITH ICON */}
          <div>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                autoComplete="current-password"
                value={form.password}
                className={`${inputClass("password")} pr-10`}
                onChange={(e) => update("password", e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, password: true }))}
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
            {touched.password && errors.password && (
              <p className="text-red-500 text-sm mt-1">{errors.password}</p>
            )}
            <div className="text-right mt-1">
              <Link to="/forgot-password" className="text-sm text-purple-600 hover:underline">
                Forgot password?
              </Link>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-full disabled:opacity-60"
          >
            {submitting && (
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            )}
            {submitting ? "Logging in..." : "Login"}
          </button>
        </form>

        <p className="text-sm text-center mt-4">
          Don’t have an account?{" "}
          <Link to="/signup" state={location.state} className="text-purple-600">
            Signup
          </Link>
        </p>

    </AuthLayout>
  );
}
