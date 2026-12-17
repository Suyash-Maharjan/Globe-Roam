// Avatar helpers. An avatar value is one of:
//   ""                 -> initials on the default colour
//   "preset:<id>"      -> initials on a preset colour
//   "https://..."      -> a profile picture URL

export const PRESET_AVATARS = [
  { id: "bronze", label: "Bronze", bg: "linear-gradient(135deg, #b57b45, #d8ad7c)" },
  { id: "forest", label: "Forest", bg: "linear-gradient(135deg, #2f4a38, #587a63)" },
  { id: "moss", label: "Moss", bg: "linear-gradient(135deg, #6b7d4e, #98a96f)" },
  { id: "clay", label: "Clay", bg: "linear-gradient(135deg, #9a5b3c, #c98a5e)" },
  { id: "dusk", label: "Dusk", bg: "linear-gradient(135deg, #3d4f63, #6a839b)" },
  { id: "sand", label: "Sand", bg: "linear-gradient(135deg, #8f7d58, #c3b189)" },
];

const DEFAULT_PRESET = PRESET_AVATARS[0];

export function presetFor(avatar) {
  if (typeof avatar === "string" && avatar.startsWith("preset:")) {
    return PRESET_AVATARS.find((p) => p.id === avatar.slice(7)) || DEFAULT_PRESET;
  }
  return DEFAULT_PRESET;
}

export function initials(name) {
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = Array.from(words[0])[0];
  const last = words.length > 1 ? Array.from(words[words.length - 1])[0] : "";
  return (first + last).toUpperCase();
}
