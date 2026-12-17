import { useState } from "react";
import { AuthContext, hash, storage } from "../auth";
import { validateProfile } from "../lib/profile";
import { updateAuthorName } from "../services/stories";

// Demo-only auth: see auth.js. Profile fields (name, avatar, createdAt) live on the
// user record; the session holds a copy so the UI can read it quickly.

function toSession(u) {
  return { name: u.name, email: u.email, avatar: u.avatar || "", joinedAt: u.createdAt || null };
}

function loadSession() {
  const session = storage.getSession();
  if (!session) return null;
  // Older sessions lack avatar/joinedAt: refresh them from the stored account.
  const record = storage.getUsers().find((u) => u.email === session.email);
  return record ? toSession(record) : session;
}

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(loadSession);
  // True after an explicit Logout, so protected pages send people home instead of to /login.
  const [signedOut, setSignedOut] = useState(false);

  async function signup({ name, email, password }) {
    const users = storage.getUsers();
    const normalized = email.trim().toLowerCase();

    if (users.some((u) => u.email === normalized)) {
      return { ok: false, error: "An account with this email already exists." };
    }

    users.push({
      name: name.trim(),
      email: normalized,
      passwordHash: await hash(password),
      avatar: "",
      createdAt: new Date().toISOString(),
    });
    storage.saveUsers(users);
    return { ok: true };
  }

  async function login({ email, password }) {
    const normalized = email.trim().toLowerCase();
    const found = storage.getUsers().find((u) => u.email === normalized);

    if (!found || found.passwordHash !== (await hash(password))) {
      return { ok: false, error: "Incorrect email or password." };
    }

    const session = toSession(found);
    storage.saveSession(session);
    setUser(session);
    setSignedOut(false);
    return { ok: true };
  }

  function logout() {
    storage.clearSession();
    setUser(null);
    setSignedOut(true);
  }

  // Updates ONLY the logged-in user's own record (looked up by the session email).
  // Email and password are deliberately not editable here.
  async function updateProfile({ name, preset, url }) {
    if (!user) return { ok: false, error: "Please log in to edit your profile." };

    const { errors, clean } = validateProfile({ name, preset, url });
    if (Object.keys(errors).length) return { ok: false, errors };

    const users = storage.getUsers();
    const index = users.findIndex((u) => u.email === user.email);
    if (index === -1) return { ok: false, error: "We could not find your account." };

    users[index] = { ...users[index], name: clean.name, avatar: clean.avatar };
    storage.saveUsers(users);

    const session = toSession(users[index]);
    storage.saveSession(session);
    setUser(session);
    await updateAuthorName(user.email, clean.name);
    return { ok: true };
  }

  return (
    <AuthContext.Provider value={{ user, signedOut, signup, login, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}
