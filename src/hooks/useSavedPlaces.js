import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useAuth } from "../auth";
import { getDestination } from "../data/destinations";
import {
  parseSaved,
  readSavedRaw,
  removeSaved,
  subscribeSaved,
  toggleSaved,
} from "../services/savedPlaces";

// Saved destinations for the logged-in user. Updates everywhere (navbar, cards,
// profile) and across browser tabs.
export function useSavedPlaces() {
  const { user } = useAuth();
  const email = user?.email;
  const raw = useSyncExternalStore(subscribeSaved, readSavedRaw, () => "");

  const items = useMemo(
    () => parseSaved(raw, email).filter((s) => getDestination(s.slug)),
    [raw, email]
  );
  const slugs = useMemo(() => new Set(items.map((s) => s.slug)), [items]);

  const isSaved = useCallback((slug) => slugs.has(slug), [slugs]);
  const toggle = useCallback((slug) => (email ? toggleSaved(email, slug) : null), [email]);
  const remove = useCallback((slug) => (email ? removeSaved(email, slug) : false), [email]);

  return { items, count: items.length, isSaved, toggle, remove };
}
