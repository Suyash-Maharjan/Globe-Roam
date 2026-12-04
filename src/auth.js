import { createContext, useContext } from "react";

// Demo-only auth: accounts live in this browser's localStorage.
// Replace with real API calls once the backend exists.
export const AuthContext = createContext(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

const USERS_KEY = "globeroam_users";
const SESSION_KEY = "globeroam_session";

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: ignore */
  }
}

export async function hash(text) {
  const data = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const storage = {
  getUsers: () => read(USERS_KEY, []),
  saveUsers: (users) => write(USERS_KEY, users),
  getSession: () => read(SESSION_KEY, null),
  saveSession: (session) => write(SESSION_KEY, session),
  clearSession: () => {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      /* ignore */
    }
  },
};
