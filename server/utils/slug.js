import crypto from "node:crypto";

export function slugify(text) {
  return String(text)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function storySlug(title) {
  const suffix = crypto.randomBytes(4).toString("hex").slice(0, 5);
  return `${slugify(title) || "story"}-${suffix}`;
}
