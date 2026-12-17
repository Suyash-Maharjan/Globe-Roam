import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth";

// Sends logged-out visitors to /login and returns them here afterwards.
// This only guards the UI: the Express API enforces login and ownership on every request.
export default function RequireAuth({ children, reason = "story" }) {
  const { user, ready, signedOut } = useAuth();
  const location = useLocation();
  if (!ready) return <main className="article-page"><p className="destination-empty">Loading…</p></main>;
  if (!user && signedOut) return <Navigate to="/" replace />;
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.hash, reason }} />;
  }
  return children;
}
