import { Navigate } from "react-router-dom";

// The admin panel moved to /admin (see src/admin/). Old links still work.
export default function AdminPayments() {
  return <Navigate to="/admin" replace />;
}
