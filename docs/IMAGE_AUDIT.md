# Globe Roam: image audit and health report

Date of audit: 18 December 2026. Tested in Chromium (Playwright), desktop 1280x900 and phone 390x800.

## The most important limit (please read)
The environment this was built in **cannot reach** `en.wikipedia.org`, `upload.wikimedia.org` or `images.unsplash.com` (the network proxy refuses those hosts). So **no real photograph was downloaded, decoded or looked at**. Everything below distinguishes three questions:

| Question | Real remote images | How it was tested |
|---|---|---|
| 1. Does the URL answer with HTTP 200? | **Not verified** | Could not reach the hosts |
| 2. Does the file decode (`naturalWidth > 0`)? | **Not verified** for real photos | Verified for the code path using a generated test PNG |
| 3. Is it the *right picture* for the place? | **Not verified** | Needs a human to look (list below) |

What *was* verified is the behaviour of the website around images, using mocked Wikipedia answers and four simulated image conditions.

## Where images come from
| Source | Used for | Notes |
|---|---|---|
| Wikipedia API (`pageimages`), fetched at runtime from each destination/attraction `wiki` title | Destination cards, detail hero, attractions, planner stops, saved places | Falls back to a text search (`query` or name) when the exact title has no image. Cached 7 days in `localStorage` |
| Direct `image` URL on a destination/attraction (admin-editable) | Optional override | Must be `https`/`http` |
| Story `coverImage` (user link) | Story cards, story page | `http(s)` only; placeholder if missing or broken |
| Avatars | Navbar, profile, admin | Initials fallback if the link fails |
| CSS backgrounds: hero (`index.css`, used twice) and the "mission" panel | Home page | **Hot-linked Unsplash photos.** Content and availability **unverified** here. A forest-green colour sits under them so the text stays readable if they do not load |

70 `wiki` titles are in the seed data (14 destinations, plus attractions/activities). Items without a `wiki` title (mostly activities) intentionally show the placeholder.

## What changed
- `SmartImage` now: shimmer while loading, fade-in on success, on-brand placeholder on failure, `loading="lazy"`, `decoding="async"`, optional `width`/`height`, `no-referrer` by default, a 20 s give-up timer, and treats a "loaded" file of zero size as a failure. It **never retries**, and never shows the browser's broken-image icon.
- Wikipedia service: 8 s request timeout, identical concurrent requests share one call, titles that found nothing are not asked again in the same session, and only `https` image URLs are accepted.
- Avatars are lazy and async-decoded.
- Hero and mission backgrounds have a colour fallback.

## Test results (real runs of the website, mocked network)
4 pages (`/`, `/destinations`, `/destinations/pokhara`, `/blog`) x 2 screen sizes x 4 conditions = 32 page loads. Conditions: **good** (valid PNG), **http404**, **corrupt** (HTTP 200 with a non-image body), **blocked** (connection fails).

| Check | Result |
|---|---|
| Visible broken-image icons (`complete` and `naturalWidth = 0`) | **0** in all 32 loads |
| "good": every image element loaded with `naturalWidth > 0` | Yes in all 8 loads |
| Failures (404 / corrupt / blocked): placeholder shown instead | Yes in all 24 loads |
| Shimmer left stuck on screen | 0 |
| Images missing `alt` | 0 |
| All images `loading="lazy"` | Yes |
| Horizontal scroll on phone | None |
| JavaScript errors | 0 |
| Retry loop: requests to one failing URL over time | Stable. Re-checked after 3 s with no growth. Where a URL was requested several times, several separate elements show that same picture (for example the Pokhara photo in the hero and elsewhere on its page) |
| Lazy loading on phone | Works: for example `/destinations` requested 6 images before scrolling and 14 after |
| Lazy loading on desktop | Chrome pre-loads generously on a tall window, so most images were requested before scrolling |

Screenshots of the failure grid and the phone view are not included in the ZIP.

## Titles to check by eye (relevance, unverified)
These come from reading the data, not from seeing photos:
- `Pottery Square` (Bhaktapur): the title is ambiguous. A search hint ("Pottery Square Bhaktapur Nepal") was added.
- `Devi's Falls` (Pokhara): probably redirects correctly; confirm the picture is the waterfall.
- `Lumbini Pillar Edict`, `Ganga Sagar, Janakpur`, `Kanyam`, `Antu Danda`, `Siddha Cave`: may have no Wikipedia photo and then use the search fallback, which can return a loosely related picture.
- Lumbini "monastic zone" uses the plain `Lumbini` page, and Ilam "tea garden" uses `Ilam, Nepal`; both will show the same picture as the destination hero. Tharu people appears for both Chitwan and Bardiya.
- Wikipedia lead images are sometimes maps, flags or logos rather than scenery. Look at every destination page once after deploy. Fix a bad one by setting an image URL you have the right to use, or a better `wiki` title, in **Admin → Destinations**.
- Seed data is applied once. If you already ran the migration, the new Pottery Square hint is in the code but not in your database; edit it in the admin if you want it.

## Copyright
No photographs were downloaded or copied into this project. Wikipedia/Wikimedia pictures are loaded from their servers at view time and carry their own licences; if you want to display credits, that needs the Commons licence data, which is not included. The Unsplash hot-links should be replaced with images you hold rights to, or checked against Unsplash's licence.

## Recommended next steps
1. After deploying, open `/destinations` and each destination page on a phone and desktop; note any wrong or missing photo.
2. Confirm the three Unsplash page backgrounds show what you want, or replace them with your own files under `public/`.
3. For fully reliable pictures, host your own optimised images and put the URLs in the admin; runtime lookups depend on Wikipedia being reachable.
