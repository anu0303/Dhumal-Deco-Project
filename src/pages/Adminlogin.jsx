import { Navigate } from "react-router-dom";

// The admin now logs in on the normal login page (/login) — like real websites.
export default function AdminLogin() {
  return <Navigate to="/login" replace />;
}
