// ✅ Form rules used by Signup, Login and Profile (the backend checks the same rules)

export const passwordRules = (pw = "") => [
  { label: "At least 8 characters", ok: pw.length >= 8 },
  { label: "One uppercase letter (A-Z)", ok: /[A-Z]/.test(pw) },
  { label: "One lowercase letter (a-z)", ok: /[a-z]/.test(pw) },
  { label: "One number (0-9)", ok: /\d/.test(pw) },
  { label: "One symbol (@ $ ! % * ? & # ^ _ -)", ok: /[@$!%*?&#^_-]/.test(pw) },
];

export const validateName = (v = "") => {
  const s = v.trim();
  if (!s) return "Full name is required";
  if (s.length < 2) return "Name is too short";
  if (!/^[A-Za-z][A-Za-z .'-]{1,49}$/.test(s)) return "Use letters only";
  return "";
};

export const validateEmail = (v = "") => {
  const s = v.trim();
  if (!s) return "Email is required";
  if (!/^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(s)) return "Enter a valid email, e.g. name@gmail.com";
  return "";
};

export const validatePhone = (v = "") => {
  if (!v) return "Mobile number is required";
  if (v.length !== 10) return "Mobile number must be 10 digits";
  if (!/^[6-9]/.test(v)) return "Mobile number must start with 6, 7, 8 or 9";
  return "";
};

export const validatePassword = (v = "") => {
  if (!v) return "Password is required";
  if (passwordRules(v).some((r) => !r.ok)) return "Password doesn't meet all the rules below";
  return "";
};
