import { Link, Navigate, useLocation } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "../auth";

// Front-end gate for /admin. It is only a convenience: every /api/admin request is checked
// again on the server (session + administrator role), so changing this code grants nothing.
export default function RequireAdmin({ children }) {
  const { user, ready, signedOut } = useAuth();
  const location = useLocation();
  if (!ready) return <div className="app-loading" role="status" aria-label="Loading" />;
  if (!user) {
    if (signedOut) return <Navigate to="/" replace />;
    return <Navigate to="/login" replace state={{ from: location.pathname, reason: "admin" }} />;
  }
  if (user.role !== "admin") {
    return (
      <main className="article-page ad-denied">
        <ShieldAlert size={40} strokeWidth={1.4} aria-hidden="true" />
        <h1>Administrators only</h1>
        <p>Your account does not have access to the admin dashboard.</p>
        <Link to="/" className="primary-btn">Back to Globe Roam</Link>
      </main>
    );
  }
  return children;
}
