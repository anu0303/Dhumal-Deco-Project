import { Navigate, useLocation } from "react-router-dom";
import { isLoggedIn } from "../api";

// ✅ Customer pages need a real login (user + login token)
export default function ProtectedRoute({ children }) {
  const location = useLocation();
  if (!isLoggedIn("customer")) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  return children;
}
