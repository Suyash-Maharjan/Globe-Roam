import { useState } from "react";
import { Mountain } from "lucide-react";

function Inner({ src, alt, className, referrerPolicy }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <Placeholder alt={alt} className={className} />;
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      referrerPolicy={referrerPolicy}
      onError={() => setFailed(true)}
    />
  );
}

function Placeholder({ alt, className = "" }) {
  return (
    <div className={`img-fallback ${className}`} role="img" aria-label={alt}>
      <Mountain size={34} strokeWidth={1.3} aria-hidden="true" />
      <span>{alt}</span>
    </div>
  );
}

// Image with a graceful fallback when the source is missing or fails to load.
export default function SmartImage({ src, alt, className = "", referrerPolicy }) {
  if (!src) return <Placeholder alt={alt} className={className} />;
  // key resets the failed state when the source changes
  return (
    <Inner key={src} src={src} alt={alt} className={className} referrerPolicy={referrerPolicy} />
  );
}
