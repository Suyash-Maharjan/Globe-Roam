import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth";

// Sends logged-out visitors to /login and returns them here afterwards.
// Demo auth only: this guards the UI, it is not a security boundary.
export default function RequireAuth({ children, reason = "story" }) {
  const { user, signedOut } = useAuth();
  const location = useLocation();
  if (!user && signedOut) return <Navigate to="/" replace />;
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.hash, reason }} />;
  }
  return children;
}
