import { createContext, useContext } from "react";

// Authentication state comes from the Express backend (HttpOnly session cookie in PostgreSQL).
// See components/AuthProvider.jsx. Nothing about accounts is stored in the browser.
export const AuthContext = createContext(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
