import { useState } from "react";
import { AuthContext, hash, storage } from "../auth";

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(() => storage.getSession());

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
    });
    storage.saveUsers(users);
    return { ok: true };
  }

  async function login({ email, password }) {
    const normalized = email.trim().toLowerCase();
    const found = storage
      .getUsers()
      .find((u) => u.email === normalized);

    if (!found || found.passwordHash !== (await hash(password))) {
      return { ok: false, error: "Incorrect email or password." };
    }

    const session = { name: found.name, email: found.email };
    storage.saveSession(session);
    setUser(session);
    return { ok: true };
  }

  function logout() {
    storage.clearSession();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, signup, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
