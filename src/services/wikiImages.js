// Loads destination photographs from Wikipedia (lead images, mostly Wikimedia
// Commons) at runtime, so no unverified image URLs are hard-coded.
//
// Lookup order for each item:
//   1. exact Wikipedia article title (batched, up to 50 per request)
//   2. a text search (item.query or "<name> Nepal") for titles that missed
// If both fail the UI shows a styled placeholder instead.

const API = "https://en.wikipedia.org/w/api.php";
const CACHE_KEY = "globeroam_wikiimg_v1";
const TTL_MS = 7 * 24 * 60 * 60 * 1000;

const memory = new Map(); // key -> url | null
const missing = new Set(); // titles that found nothing this session: never looked up again
const inflight = new Map(); // request signature -> Promise (identical concurrent calls share one request)
const TIMEOUT_MS = 8000;

// Only plain https image URLs are ever handed to <img>.
const safeUrl = (u) => (typeof u === "string" && /^https:\/\//i.test(u) ? u : null);

function readStore() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeStore(store) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(store));
  } catch {
    /* storage unavailable or full: ignore */
  }
}

export function getCachedImage(key) {
  if (memory.has(key)) return memory.get(key);
  const hit = readStore()[key];
  if (hit && Date.now() - hit.t < TTL_MS && hit.u) {
    memory.set(key, hit.u);
    return hit.u;
  }
  return undefined;
}

function remember(key, url) {
  memory.set(key, url);
  if (!url) return;
  const store = readStore();
  store[key] = { u: url, t: Date.now() };
  writeStore(store);
}

function getJson(params) {
  const qs = new URLSearchParams({ format: "json", origin: "*", ...params }).toString();
  if (inflight.has(qs)) return inflight.get(qs);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  const p = fetch(`${API}?${qs}`, { signal: ctrl.signal })
    .then((res) => {
      if (!res.ok) throw new Error(`Wikipedia API ${res.status}`);
      return res.json();
    })
    .finally(() => {
      clearTimeout(timer);
      inflight.delete(qs);
    });
  inflight.set(qs, p);
  return p;
}

async function lookupTitles(titles) {
  const found = {};
  for (let i = 0; i < titles.length; i += 50) {
    const chunk = titles.slice(i, i + 50);
    const data = await getJson({
      action: "query",
      redirects: "1",
      prop: "pageimages",
      piprop: "thumbnail",
      pithumbsize: "960",
      pilimit: "50",
      titles: chunk.join("|"),
    });
    const q = data.query || {};
    const norm = Object.fromEntries((q.normalized || []).map((n) => [n.from, n.to]));
    const redir = Object.fromEntries((q.redirects || []).map((r) => [r.from, r.to]));
    const byTitle = {};
    Object.values(q.pages || {}).forEach((p) => {
      if (safeUrl(p.thumbnail?.source)) byTitle[p.title] = p.thumbnail.source;
    });
    chunk.forEach((t) => {
      const n = norm[t] || t;
      const r = redir[n] || n;
      if (byTitle[r]) found[t] = byTitle[r];
    });
  }
  return found;
}

async function searchImage(query) {
  const data = await getJson({
    action: "query",
    generator: "search",
    gsrsearch: query,
    gsrlimit: "4",
    prop: "pageimages",
    piprop: "thumbnail",
    pithumbsize: "960",
  });
  const pages = Object.values(data.query?.pages || {})
    .filter((p) => safeUrl(p.thumbnail?.source))
    .sort((a, b) => a.index - b.index);
  return pages[0]?.thumbnail.source || null;
}

// requests: [{ id, title, query }] -> { [id]: url | null }
export async function fetchImages(requests) {
  const out = {};
  const todo = [];
  requests.forEach((r) => {
    const cached = r.title ? getCachedImage(r.title) : undefined;
    if (cached) out[r.id] = cached;
    else if (!(r.title && missing.has(r.title))) todo.push(r);
  });
  if (!todo.length) return out;

  let byTitle = {};
  try {
    byTitle = await lookupTitles([...new Set(todo.map((r) => r.title).filter(Boolean))]);
  } catch {
    return out; // offline or blocked: placeholders will show
  }

  const missed = [];
  todo.forEach((r) => {
    const url = byTitle[r.title];
    if (url) {
      remember(r.title, url);
      out[r.id] = url;
    } else {
      missed.push(r);
    }
  });

  // Text-search fallback, capped to keep request counts small.
  await Promise.all(
    missed.slice(0, 10).map(async (r) => {
      try {
        const url = await searchImage(r.query || r.title);
        if (url) {
          remember(r.title, url);
          out[r.id] = url;
        } else if (r.title) {
          missing.add(r.title);
        }
      } catch {
        /* network trouble: placeholder shows, and it is retried on the next page load, not in a loop */
      }
    })
  );
  return out;
}
