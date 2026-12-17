import { useEffect, useMemo, useState } from "react";
import { fetchImages, getCachedImage } from "../services/wikiImages";

// requests: [{ id, title, query, image? }] -> { [id]: url | undefined }
// Items with an explicit `image` use it directly.
export function useWikiImages(requests) {
  const sig = requests.map((r) => `${r.id}=${r.title || ""}`).join("|");
  const [fetched, setFetched] = useState({ sig: "", urls: {} });

  useEffect(() => {
    let cancelled = false;
    const wanted = requests.filter((r) => !r.image && r.title);
    if (!wanted.length) return undefined;
    fetchImages(wanted).then((urls) => {
      if (!cancelled) setFetched({ sig, urls });
    });
    return () => {
      cancelled = true;
    };
    // `sig` captures everything in `requests` that matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  return useMemo(() => {
    const out = {};
    requests.forEach((r) => {
      out[r.id] =
        r.image ||
        (fetched.sig === sig ? fetched.urls[r.id] : undefined) ||
        (r.title ? getCachedImage(r.title) : undefined);
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, fetched]);
}
