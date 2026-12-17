// Optional, explicit migration of data from the OLD localStorage-only prototype.
//
// Nothing here runs automatically. Old demo accounts and their SHA-256 password hashes are never
// imported: people register again. Only story text and saved-place slugs can be brought over,
// by the person themselves, through the normal validated API.

import { createStory } from "./stories";
import { setSaved } from "./savedPlaces";
import { getDestination } from "../data/destinations";

const KEYS = {
  stories: "globeroam_stories_v1",
  saved: "globeroam_saved_v1",
  users: "globeroam_users",
  session: "globeroam_session",
};

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function cleanStories(list) {
  return (Array.isArray(list) ? list : [])
    .filter((s) => s && typeof s.title === "string" && typeof s.content === "string")
    .map((s) => ({
      title: s.title,
      destination: s.destination || "nepal",
      category: s.category || "Personal Experience",
      summary: s.summary || "",
      content: s.content,
      coverImage: s.coverImage || "",
      authorEmail: s.authorEmail || "",
      createdAt: s.createdAt || "",
    }));
}

export function readLegacy() {
  const map = read(KEYS.saved);
  return {
    stories: cleanStories(read(KEYS.stories)),
    saved: map && typeof map === "object" && !Array.isArray(map) ? map : {},
    hasAccounts: Array.isArray(read(KEYS.users)) && read(KEYS.users).length > 0,
  };
}

export function hasLegacyData() {
  const l = readLegacy();
  return l.stories.length > 0 || Object.keys(l.saved).length > 0 || l.hasAccounts || !!read(KEYS.session);
}

// Saved slugs the old prototype stored for this email (case-insensitive).
export function legacySavedFor(email, legacy = readLegacy()) {
  const key = Object.keys(legacy.saved).find((k) => k.toLowerCase() === String(email).toLowerCase());
  const list = key && Array.isArray(legacy.saved[key]) ? legacy.saved[key] : [];
  return list.map((s) => s?.slug).filter((slug) => typeof slug === "string" && getDestination(slug));
}

// A backup file people can keep or move to another browser. No passwords or password hashes.
export function buildBackup() {
  const { stories, saved } = readLegacy();
  return JSON.stringify({ app: "globe-roam", kind: "legacy-backup", version: 1, exportedAt: new Date().toISOString(), stories, saved }, null, 2);
}

export function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("That file is not valid JSON.");
  }
  if (!data || data.app !== "globe-roam" || data.kind !== "legacy-backup") {
    throw new Error("That does not look like a Globe Roam backup file.");
  }
  return {
    stories: cleanStories(data.stories),
    saved: data.saved && typeof data.saved === "object" && !Array.isArray(data.saved) ? data.saved : {},
    hasAccounts: false,
  };
}

// Posts each story through the normal API (so every rule is checked by the server).
export async function importStories(stories) {
  let imported = 0;
  const failed = [];
  for (const s of stories) {
    try {
      await createStory(s);
      imported++;
    } catch (err) {
      const detail = err.fields ? Object.values(err.fields)[0] : err.message;
      failed.push({ title: s.title, reason: detail });
    }
  }
  return { imported, failed };
}

export async function importSaved(slugs) {
  let imported = 0;
  for (const slug of slugs) {
    try {
      await setSaved(slug, true);
      imported++;
    } catch {
      /* skip this one */
    }
  }
  return imported;
}

// Removes the old demo data (accounts + hashes, session, stories, saved places) from THIS browser.
export function clearLegacy() {
  for (const key of Object.values(KEYS)) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  }
}
