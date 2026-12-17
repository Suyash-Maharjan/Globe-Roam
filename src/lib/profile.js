import { PRESET_AVATARS } from "./avatar";
import { safeImageUrl } from "./text";

export const NAME_LIMITS = { min: 2, max: 40 };

// Validates profile edits. `preset` is a preset id or "", `url` is a picture URL or "".
// Returns { errors, clean } where clean = { name, avatar } when there are no errors.
export function validateProfile({ name, preset, url }) {
  const errors = {};
  const cleanName = String(name).replace(/\s+/g, " ").trim();
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(cleanName)) errors.name = "Name contains invalid characters.";
  else if (cleanName.length < NAME_LIMITS.min) errors.name = `Display name must be at least ${NAME_LIMITS.min} characters.`;
  else if (cleanName.length > NAME_LIMITS.max) errors.name = `Display name must be at most ${NAME_LIMITS.max} characters.`;

  const rawUrl = String(url).trim();
  let avatar = "";
  if (rawUrl) {
    const safe = rawUrl.length <= 500 ? safeImageUrl(rawUrl) : null;
    if (!safe) errors.url = "Enter a valid image link starting with https:// (or leave it blank).";
    else avatar = safe;
  } else if (PRESET_AVATARS.some((p) => p.id === preset)) {
    avatar = `preset:${preset}`;
  }

  return { errors, clean: { name: cleanName, avatar } };
}
