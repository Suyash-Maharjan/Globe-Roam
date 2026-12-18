import { useEffect, useState } from "react";
import { loadDestinations } from "../services/destinations";

// Waits (briefly) for the destination list before rendering the site, so pages never flash
// outdated content. On failure the built-in copy of the data is used.
export default function DestinationsProvider({ children }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    loadDestinations()
      .catch(() => {}) // fall back to bundled data
      .finally(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);
  if (!ready) return <div className="app-loading" role="status" aria-label="Loading Globe Roam" />;
  return children;
}
