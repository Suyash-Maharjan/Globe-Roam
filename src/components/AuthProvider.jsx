import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AuthContext } from "../auth";
import { validateProfile } from "../lib/profile";
import { api, errorMessage, setUnauthorizedHandler } from "../services/api";
import { loadSaved, resetSaved } from "../services/savedPlaces";
import { useToast } from "../toast";

// Real authentication: the Express backend owns passwords (bcrypt) and sessions (PostgreSQL).
// This provider only mirrors "who is logged in" for the UI and restores it on page refresh.

function toUser(u) {
  return { id: u.id, name: u.name, email: u.email, avatar: u.profilePicture || "", joinedAt: u.createdAt, role: u.role };
}

// Flattens server validation errors into { error, errors } for forms.
function failure(err, fallback) {
  const fields = err?.fields || null;
  const first = fields ? Object.values(fields)[0] : null;
  return { ok: false, error: first || errorMessage(err, fallback), serverFields: fields };
}

export default function AuthProvider({ children }) {
  const toast = useToast();
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false); // false until the first /auth/me answer arrives
  // True after an explicit Logout, so protected pages send people home instead of to /login.
  const [signedOut, setSignedOut] = useState(false);

  const userRef = useRef(null);
  useEffect(() => {
    userRef.current = user;
  });

  const clear = useCallback(() => {
    setUser(null);
    resetSaved();
  }, []);

  // Restore the session after a refresh.
  useEffect(() => {
    let cancelled = false;
    api.get("/auth/me").then(
      ({ user: u }) => {
        if (cancelled) return;
        if (u) {
          setUser(toUser(u));
          loadSaved(u.id);
        }
        setReady(true);
      },
      () => !cancelled && setReady(true) // server down: treat as logged out; forms will show the error
    );
    return () => {
      cancelled = true;
    };
  }, []);

  // If any request later reports "not logged in" (session expired), log the UI out too.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (userRef.current) toast.info("Your session has ended. Please log in again.");
      setUser(null);
      resetSaved();
    });
    return () => setUnauthorizedHandler(null);
  }, [toast]);

  const begin = useCallback((u) => {
    const mapped = toUser(u);
    setUser(mapped);
    setSignedOut(false);
    loadSaved(mapped.id);
    return mapped;
  }, []);

  const signup = useCallback(
    async ({ name, email, password }) => {
      try {
        const { user: u } = await api.post("/auth/register", { name, email, password });
        begin(u);
        return { ok: true };
      } catch (err) {
        return failure(err, "Could not create your account.");
      }
    },
    [begin]
  );

  const login = useCallback(
    async ({ email, password }) => {
      try {
        const { user: u } = await api.post("/auth/login", { email, password });
        begin(u);
        return { ok: true };
      } catch (err) {
        return failure(err, "Could not log you in.");
      }
    },
    [begin]
  );

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch (err) {
      toast.error(errorMessage(err, "Could not log out. Please try again."));
      return false;
    }
    clear();
    setSignedOut(true);
    return true;
  }, [clear, toast]);

  // Name and picture only. Email, role and id can never be changed from the client.
  const updateProfile = useCallback(async ({ name, preset, url }) => {
    const { errors, clean } = validateProfile({ name, preset, url });
    if (Object.keys(errors).length) return { ok: false, errors };
    try {
      const { user: u } = await api.patch("/profile", { name: clean.name, profilePicture: clean.avatar });
      setUser(toUser(u)); // navbar and profile update immediately
      return { ok: true };
    } catch (err) {
      const f = err.fields;
      if (f) return { ok: false, errors: { name: f.name, url: f.profilePicture } };
      return { ok: false, error: errorMessage(err, "Could not update your profile.") };
    }
  }, []);

  const changePassword = useCallback(async ({ currentPassword, newPassword }) => {
    try {
      const res = await api.post("/profile/password", { currentPassword, newPassword });
      return { ok: true, message: res.message };
    } catch (err) {
      if (err.fields) return { ok: false, errors: err.fields };
      return { ok: false, error: errorMessage(err, "Could not change your password.") };
    }
  }, []);

  const value = useMemo(
    () => ({ user, ready, signedOut, signup, login, logout, updateProfile, changePassword }),
    [user, ready, signedOut, signup, login, logout, updateProfile, changePassword]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
