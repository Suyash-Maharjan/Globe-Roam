// Saved destinations, stored in PostgreSQL per account (see server/controllers/saved.js).
// A tiny module-level store keeps every bookmark button, the profile page and the stats
// in sync, with optimistic updates that roll back if the server refuses.

import { api } from "./api";

let state = { userId: null, status: "idle", items: [] };
const listeners = new Set();

function emit(next) {
  state = next;
  listeners.forEach((l) => l());
}

export const subscribeSaved = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const getSavedSnapshot = () => state;

export async function loadSaved(userId) {
  emit({ userId, status: "loading", items: [] });
  try {
    const { saved } = await api.get("/saved");
    if (state.userId === userId) emit({ userId, status: "ready", items: saved.map((s) => ({ slug: s.destinationId, savedAt: s.savedAt })) });
  } catch {
    if (state.userId === userId) emit({ userId, status: "error", items: [] });
  }
}

// Called on logout / expired session so the next account never sees this list.
export function resetSaved() {
  emit({ userId: null, status: "idle", items: [] });
}

// Optimistic: updates the UI at once, then tells the server. Throws (after rolling back) on failure.
export async function setSaved(slug, wantSaved) {
  const before = state;
  const without = before.items.filter((i) => i.slug !== slug);
  emit({ ...before, items: wantSaved ? [{ slug, savedAt: new Date().toISOString() }, ...without] : without });
  try {
    if (wantSaved) await api.put(`/saved/${encodeURIComponent(slug)}`);
    else await api.del(`/saved/${encodeURIComponent(slug)}`);
  } catch (err) {
    if (state.userId === before.userId) emit({ ...state, items: before.items });
    throw err;
  }
}
