// Community story storage.
//
// PROTOTYPE: stories live in this browser's localStorage, so they are only
// visible in the same browser on the same device.
//
// BACKEND-READY: every function is async and returns plain objects. To connect a
// real backend, replace the bodies below with fetch() calls (for example
// GET /api/stories, POST /api/stories) and keep the signatures. The author must
// then be taken from the server-side session, not from the client.

import { slugify, safeImageUrl } from "../lib/text";

const KEY = "globeroam_stories_v1";

export const LIMITS = {
  title: { min: 5, max: 120 },
  summary: { min: 20, max: 240 },
  content: { min: 200, max: 20000 },
};

function readAll() {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((s) => s && s.id && s.title) : [];
  } catch {
    return [];
  }
}

function writeAll(list) {
  localStorage.setItem(KEY, JSON.stringify(list)); // may throw if full or blocked
}

export function validateStory(v) {
  const errors = {};
  const title = v.title.trim();
  const summary = v.summary.trim();
  const content = v.content.trim();

  if (title.length < LIMITS.title.min) errors.title = `Title must be at least ${LIMITS.title.min} characters.`;
  else if (title.length > LIMITS.title.max) errors.title = `Title must be at most ${LIMITS.title.max} characters.`;

  if (!v.destination) errors.destination = "Choose a destination.";
  if (!v.category) errors.category = "Choose a category.";

  if (summary.length < LIMITS.summary.min) errors.summary = `Short description must be at least ${LIMITS.summary.min} characters.`;
  else if (summary.length > LIMITS.summary.max) errors.summary = `Short description must be at most ${LIMITS.summary.max} characters.`;

  if (content.length < LIMITS.content.min) errors.content = `Article must be at least ${LIMITS.content.min} characters (currently ${content.length}).`;
  else if (content.length > LIMITS.content.max) errors.content = `Article must be at most ${LIMITS.content.max} characters.`;

  if (v.coverImage.trim() && !safeImageUrl(v.coverImage)) {
    errors.coverImage = "Enter a valid image link starting with https:// (or leave it blank).";
  }
  return errors;
}

export async function listStories() {
  return readAll().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getStory(id) {
  return readAll().find((s) => s.id === id) || null;
}

export async function listStoriesByAuthor(email) {
  const all = await listStories();
  return all.filter((s) => s.authorEmail === email);
}

// `author` = { name, email } from the logged-in user.
export async function createStory(values, author) {
  const errors = validateStory(values);
  if (Object.keys(errors).length) {
    const err = new Error("Invalid story");
    err.fields = errors;
    throw err;
  }
  const id = `${slugify(values.title) || "story"}-${Math.random().toString(36).slice(2, 7)}`;
  const story = {
    id,
    title: values.title.trim(),
    destination: values.destination,
    category: values.category,
    summary: values.summary.trim(),
    content: values.content.trim(),
    coverImage: safeImageUrl(values.coverImage) || "",
    authorName: author.name,
    authorEmail: author.email,
    createdAt: new Date().toISOString(),
  };
  writeAll([story, ...readAll()]);
  return story;
}

export async function deleteStory(id, authorEmail) {
  const all = readAll();
  const next = all.filter((s) => !(s.id === id && s.authorEmail === authorEmail));
  writeAll(next);
  return next.length !== all.length;
}

// Edit a story. Only the author (matched by email) can update it.
export async function updateStory(id, values, authorEmail) {
  const errors = validateStory(values);
  if (Object.keys(errors).length) {
    const err = new Error("Invalid story");
    err.fields = errors;
    throw err;
  }
  const all = readAll();
  const index = all.findIndex((s) => s.id === id && s.authorEmail === authorEmail);
  if (index === -1) throw new Error("Story not found, or you do not own it.");
  const story = {
    ...all[index],
    title: values.title.trim(),
    destination: values.destination,
    category: values.category,
    summary: values.summary.trim(),
    content: values.content.trim(),
    coverImage: safeImageUrl(values.coverImage) || "",
    updatedAt: new Date().toISOString(),
  };
  all[index] = story;
  writeAll(all);
  return story;
}

// Keeps the byline in step when an author changes their display name.
export async function updateAuthorName(email, name) {
  const all = readAll();
  let changed = false;
  const next = all.map((s) => {
    if (s.authorEmail === email && s.authorName !== name) {
      changed = true;
      return { ...s, authorName: name };
    }
    return s;
  });
  if (changed) {
    try {
      writeAll(next);
    } catch {
      /* storage full or blocked: bylines keep the old name */
    }
  }
}
