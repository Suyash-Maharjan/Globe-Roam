import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useAuth } from "../auth";
import { getDestination } from "../data/destinations";
import { getSavedSnapshot, setSaved, subscribeSaved } from "../services/savedPlaces";
import { errorMessage } from "../services/api";
import { useToast } from "../toast";

// Saved destinations for the logged-in user. Updates everywhere (navbar, cards, profile).
export function useSavedPlaces() {
  const { user } = useAuth();
  const toast = useToast();
  const snap = useSyncExternalStore(subscribeSaved, getSavedSnapshot, getSavedSnapshot);
  const mine = !!user && snap.userId === user.id;

  const items = useMemo(() => (mine ? snap.items.filter((s) => getDestination(s.slug)) : []), [mine, snap.items]);
  const slugs = useMemo(() => new Set(items.map((s) => s.slug)), [items]);
  const isSaved = useCallback((slug) => slugs.has(slug), [slugs]);

  const change = useCallback(
    async (slug, want) => {
      if (!user) return null;
      const name = getDestination(slug)?.name || "place";
      try {
        await setSaved(slug, want);
        toast.success(want ? `${name} saved to your profile.` : `${name} removed from saved places.`);
        return want;
      } catch (err) {
        toast.error(errorMessage(err, `Could not update ${name}.`));
        return null;
      }
    },
    [user, toast]
  );

  const toggle = useCallback((slug) => change(slug, !slugs.has(slug)), [change, slugs]);
  const remove = useCallback((slug) => change(slug, false), [change]);

  return { items, count: items.length, loading: mine && snap.status === "loading", failed: mine && snap.status === "error", isSaved, toggle, remove };
}
