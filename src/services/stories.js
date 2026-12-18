// Community stories, stored in PostgreSQL (see server/controllers/stories.js).
// The author always comes from the server-side session, never from the browser.
//
// For the existing UI the story's `id` is its URL slug (used in /blog/:id).

import { api } from "./api";
import { safeImageUrl } from "../lib/text";

export const LIMITS = {
  title: { min: 5, max: 120 },
  summary: { min: 20, max: 240 },
  content: { min: 200, max: 20000 },
};

// Fast client-side feedback. The server repeats every check and is the source of truth.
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

const toStory = (s) => ({ ...s, uuid: s.id, id: s.slug });

function payload(v) {
  return {
    title: v.title.trim(),
    destination: v.destination,
    category: v.category,
    summary: v.summary.trim(),
    content: v.content.trim(),
    coverImage: safeImageUrl(v.coverImage) || "",
  };
}

// Throws an Error carrying `.fields` when the server rejects specific fields.
function wrap(err) {
  if (err.fields) {
    const e = new Error("Invalid story");
    e.fields = err.fields;
    throw e;
  }
  throw err;
}

export async function listStories({ destination } = {}) {
  const q = destination ? `?destination=${encodeURIComponent(destination)}` : "";
  return (await api.get(`/stories${q}`)).stories.map(toStory);
}

export async function listMyStories() {
  return (await api.get("/stories/mine")).stories.map(toStory);
}

// Returns null when the story does not exist (or is not visible to this person).
export async function getStory(id) {
  try {
    return toStory((await api.get(`/stories/${encodeURIComponent(id)}`)).story);
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

export async function createStory(values) {
  try {
    return toStory((await api.post("/stories", payload(values))).story);
  } catch (err) {
    return wrap(err);
  }
}

export async function updateStory(id, values) {
  try {
    return toStory((await api.put(`/stories/${encodeURIComponent(id)}`, payload(values))).story);
  } catch (err) {
    return wrap(err);
  }
}

export async function deleteStory(id) {
  await api.del(`/stories/${encodeURIComponent(id)}`);
}
