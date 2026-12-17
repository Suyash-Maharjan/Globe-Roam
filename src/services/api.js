// The one place the frontend talks to the Express backend.
// - Sends the HttpOnly session cookie automatically (credentials: "include").
// - Turns every failure into an ApiError with a message that is safe to show to people.
// No secrets live here: the session cookie is set by the server and cannot be read by JavaScript.

// Same-origin "/api" in development (Vite proxies it) and when Express serves the build.
// If the API lives on another domain, set VITE_API_URL (a public URL, never a secret).
const BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "") + "/api";

export class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields || null;
  }
}

let onUnauthorized = null;
// AuthProvider registers a callback so an expired session logs the UI out cleanly.
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

async function request(method, path, body) {
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      credentials: "include",
      headers: body === undefined ? { Accept: "application/json" } : { Accept: "application/json", "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "NETWORK", "Cannot reach the Globe Roam server. Check your connection and try again.");
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty or non-JSON body (for example the dev proxy when the API is not running) */
  }

  if (!res.ok) {
    const e = data?.error;
    if (res.status === 401 && onUnauthorized && !path.startsWith("/auth/login")) onUnauthorized();
    throw new ApiError(
      res.status,
      e?.code || "SERVER",
      e?.message || "The server is not responding. Please try again in a moment.",
      e?.fields
    );
  }
  return data;
}

export const api = {
  get: (path) => request("GET", path),
  post: (path, body = {}) => request("POST", path, body),
  put: (path, body = {}) => request("PUT", path, body),
  patch: (path, body = {}) => request("PATCH", path, body),
  del: (path) => request("DELETE", path),
};

// Message to show for any caught error.
export function errorMessage(err, fallback = "Something went wrong. Please try again.") {
  return err instanceof ApiError ? err.message : fallback;
}
