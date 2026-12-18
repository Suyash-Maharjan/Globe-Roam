import { useEffect, useState } from "react";
import { Mountain } from "lucide-react";

// A slow or hung image gives up after this long and shows the placeholder (never retried).
const GIVE_UP_MS = 20000;

function Placeholder({ alt, className = "" }) {
  return (
    <div className={`img-fallback ${className}`} role="img" aria-label={alt}>
      <Mountain size={34} strokeWidth={1.3} aria-hidden="true" />
      <span>{alt}</span>
    </div>
  );
}

function Inner({ src, alt, className, referrerPolicy, width, height }) {
  const [state, setState] = useState("loading"); // loading | loaded | failed

  useEffect(() => {
    const t = setTimeout(() => setState((s) => (s === "loading" ? "failed" : s)), GIVE_UP_MS);
    return () => clearTimeout(t);
  }, []);

  if (state === "failed") return <Placeholder alt={alt} className={className} />;
  return (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      className={`smart-img ${state === "loaded" ? "is-loaded" : "is-loading"} ${className}`}
      loading="lazy"
      decoding="async"
      referrerPolicy={referrerPolicy || "no-referrer"}
      // A zero-sized "success" (corrupt or empty file) is treated as a failure, so no broken-image icon is ever shown.
      onLoad={(e) => setState(e.currentTarget.naturalWidth > 0 ? "loaded" : "failed")}
      onError={() => setState("failed")}
    />
  );
}

// Image with a shimmer while loading and an on-brand placeholder when the source is missing or fails.
// Parents should give the image box a size or aspect-ratio so nothing jumps when it appears.
export default function SmartImage({ src, alt, className = "", referrerPolicy, width, height }) {
  if (!src) return <Placeholder alt={alt} className={className} />;
  // key resets the state when the source changes
  return <Inner key={src} src={src} alt={alt} className={className} referrerPolicy={referrerPolicy} width={width} height={height} />;
}
