// Saved places (bookmarked destinations), stored per user.
//
// PROTOTYPE: kept in this browser's localStorage under the user's email, so two
// accounts in the same browser never share a list. Replace with API calls
// (e.g. GET/PUT /api/me/saved-places) once a backend exists.

const KEY = "globeroam_saved_v1";
const EVENT = "globeroam-saved-changed";

function readMap() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

// Raw string snapshot used with useSyncExternalStore.
export function readSavedRaw() {
  try {
    return localStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
}

export function subscribeSaved(callback) {
  window.addEventListener("storage", callback);
  window.addEventListener(EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(EVENT, callback);
  };
}

// Newest first: [{ slug, savedAt }]
export function parseSaved(raw, email) {
  if (!raw || !email) return [];
  try {
    const list = JSON.parse(raw)?.[email];
    return Array.isArray(list) ? list.filter((s) => s && typeof s.slug === "string") : [];
  } catch {
    return [];
  }
}

function write(map) {
  try {
    localStorage.setItem(KEY, JSON.stringify(map));
    window.dispatchEvent(new Event(EVENT));
    return true;
  } catch {
    return false;
  }
}

// Returns the new saved state (true = saved), or null if storage failed.
export function toggleSaved(email, slug) {
  const map = readMap();
  const list = Array.isArray(map[email]) ? map[email] : [];
  const exists = list.some((s) => s.slug === slug);
  map[email] = exists
    ? list.filter((s) => s.slug !== slug)
    : [{ slug, savedAt: new Date().toISOString() }, ...list];
  return write(map) ? !exists : null;
}

export function removeSaved(email, slug) {
  const map = readMap();
  map[email] = (Array.isArray(map[email]) ? map[email] : []).filter((s) => s.slug !== slug);
  return write(map);
}
