import { useState } from "react";
import { initials, presetFor } from "../lib/avatar";
import { safeImageUrl } from "../lib/text";

function Initials({ name, avatar, size, className }) {
  return (
    <span
      className={`avatar ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4), background: presetFor(avatar).bg }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

function Picture({ url, name, avatar, size, className }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <Initials name={name} avatar={avatar} size={size} className={className} />;
  return (
    <img
      className={`avatar avatar-img ${className}`}
      style={{ width: size, height: size }}
      src={url}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}

// Circular avatar: profile picture when a valid URL is set, otherwise initials.
// Decorative: the user's name is always shown as text nearby.
export default function Avatar({ name, avatar, size = 36, className = "" }) {
  const isPreset = typeof avatar === "string" && avatar.startsWith("preset:");
  const url = avatar && !isPreset ? safeImageUrl(avatar) : null;
  if (url) {
    // key resets the "failed" state if the URL changes
    return <Picture key={url} url={url} name={name} avatar={avatar} size={size} className={className} />;
  }
  return <Initials name={name} avatar={avatar} size={size} className={className} />;
}
