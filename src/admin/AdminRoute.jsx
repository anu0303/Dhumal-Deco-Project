import { Navigate } from "react-router-dom";
import { isLoggedIn } from "../api";

// ✅ Only the admin can open the admin panel. Customers are sent back to the website.
export default function AdminRoute({ children }) {
  if (isLoggedIn("admin")) return children;
  if (isLoggedIn("customer")) return <Navigate to="/" replace />;
  return <Navigate to="/login" state={{ from: "/admin" }} replace />;
}
