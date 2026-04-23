import { useState } from "react";
import { toast } from "react-toastify";
import { Eye, EyeOff } from "lucide-react";

export default function Signup() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});

  // PASSWORD RULES
  const rules = {
    length: form.password.length >= 6,
    upper: /[A-Z]/.test(form.password),
    lower: /[a-z]/.test(form.password),
    number: /\d/.test(form.password),
    special: /[@$!%*?&]/.test(form.password),
  };

  const strength = Object.values(rules).filter(Boolean).length;

  const getStrengthColor = () => {
    if (strength <= 2) return "bg-red-400";
    if (strength <= 4) return "bg-yellow-400";
    return "bg-green-500";
  };

  const validateForm = () => {
    let newErrors = {};

    if (!form.name.trim()) {
      newErrors.name = "Name is required";
    }

    if (!form.email.includes("@")) {
      newErrors.email = "Enter a valid email";
    }

    if (strength < 5) {
      newErrors.password = "Password is too weak";
    }

    if (form.password !== form.confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      toast.error("Please fix the errors ❌");
      return;
    }

    try {
      const res = await fetch("http://localhost:5000/api/users/signup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(form),
      });

      const data = await res.json();

      if (res.ok) {
        toast.success("Account created successfully 🎉");
        localStorage.setItem("user", JSON.stringify(form));
        window.location.href = "/";
      } else {
        toast.error(data.message || "Signup failed ❌");
      }
    } catch (err) {
      console.error(err);
      toast.error("Server error ❌");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f3eef7]">
      <div className="bg-white p-8 rounded-xl shadow w-full max-w-md">

        <h2 className="text-2xl font-semibold mb-6 text-center">
          Create Account
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">

          {/* NAME */}
          <div>
            <input
              type="text"
              placeholder="Full Name"
              className={`w-full border p-3 rounded-lg ${
                errors.name ? "border-red-400" : ""
              }`}
              onChange={(e) =>
                setForm({
                  ...form,
                  name: e.target.value.replace(/[^A-Za-z\s]/g, ""),
                })
              }
              required
            />
            {errors.name && (
              <p className="text-red-500 text-sm mt-1">{errors.name}</p>
            )}
          </div>

          {/* EMAIL */}
          <div>
            <input
              type="email"
              placeholder="Email"
              className={`w-full border p-3 rounded-lg ${
                errors.email ? "border-red-400" : ""
              }`}
              onChange={(e) =>
                setForm({ ...form, email: e.target.value })
              }
              required
            />
            {errors.email && (
              <p className="text-red-500 text-sm mt-1">{errors.email}</p>
            )}
          </div>

          {/* PASSWORD */}
          <div>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                className={`w-full border p-3 rounded-lg ${
                  errors.password ? "border-red-400" : ""
                }`}
                onChange={(e) =>
                  setForm({ ...form, password: e.target.value })
                }
                required
              />

              <span
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3 cursor-pointer text-gray-500"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </span>
            </div>

            {/* STRENGTH BAR */}
            <div className="h-2 mt-2 rounded bg-gray-200">
              <div
                className={`h-2 rounded ${getStrengthColor()}`}
                style={{ width: `${(strength / 5) * 100}%` }}
              ></div>
            </div>

            {errors.password && (
              <p className="text-red-500 text-sm mt-1">{errors.password}</p>
            )}
          </div>

          {/* CONFIRM PASSWORD */}
          <div>
            <input
              type="password"
              placeholder="Confirm Password"
              className={`w-full border p-3 rounded-lg ${
                errors.confirmPassword ? "border-red-400" : ""
              }`}
              onChange={(e) =>
                setForm({ ...form, confirmPassword: e.target.value })
              }
              required
            />

            {form.confirmPassword && (
              <p
                className={`text-sm mt-1 ${
                  form.password === form.confirmPassword
                    ? "text-green-600"
                    : "text-red-500"
                }`}
              >
                {form.password === form.confirmPassword
                  ? "Passwords match ✔"
                  : "Passwords do not match"}
              </p>
            )}
          </div>

          {/* BUTTON */}
          <button
            type="submit"
            className="w-full py-3 rounded-lg font-medium text-white bg-gradient-to-r from-purple-500 to-pink-500"
          >
            Sign Up
          </button>

        </form>

        <p className="text-sm text-center mt-4">
          Already have an account?{" "}
          <a href="/login" className="text-purple-600">
            Login
          </a>
        </p>

      </div>
    </div>
  );
}