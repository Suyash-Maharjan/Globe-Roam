# Globe Roam: Nepal Travel Discovery & Planning

A Nepal-focused travel site built with React 19, Vite, React Router and plain CSS.

## Run it
```bash
npm install
npm run dev        # http://localhost:5173
npm run lint
npm run build      # production build in dist/
npm run preview    # serve the build
```

## Routes
| Route | Page |
|---|---|
| `/` | Home |
| `/destinations` | Browse, search, filter (province, region, category) |
| `/destinations/:slug` | Destination detail with attractions and experiences (e.g. `/destinations/pokhara`) |
| `/planner` | Trip recommendation and simple itinerary |
| `/book` | Flights, Buses, Hotels search handoff to external providers |
| `/blog` | Editorial guides and community stories |
| `/blog/:id` | Full article |
| `/blog/write` | Share your story (login required) |
| `/profile` | Your profile: edit name/picture, My Stories (open, edit, delete), Saved Places (login required). Tabs: `/profile#stories`, `/profile#saved` |
| `/blog/edit/:id` | Edit one of your own stories (login required, author only) |
| `/login`, `/signup`, `/contact` | Existing pages |

## Where things live
- `src/data/destinations.js`: all destination, attraction and activity content (edit here)
- `src/data/articles.js`: editorial articles and blog categories
- `src/data/booking.js`: airports and external provider link builders
- `src/lib/planner.js`: rule-based recommendation and itinerary logic
- `src/components/AuthProvider.jsx` + `src/auth.js`: demo auth context (now also holds avatar, join date and `updateProfile`)
- `src/services/savedPlaces.js`: bookmarks, stored per user email in localStorage
- `src/services/stories.js`: community story storage (async API, localStorage today)
- `src/services/wikiImages.js`: runtime photo lookup from Wikipedia / Wikimedia Commons

## Important limitations
- **Auth is a demo.** Accounts and sessions live in localStorage. It is not secure authentication. Display name and picture can be edited; email is read-only, and password change/recovery are intentionally not offered until a real auth backend exists.
- **Saved places and profile data are per browser.** They are keyed by the logged-in user's email, so accounts in one browser do not mix, but nothing syncs across devices.
- **Community stories are stored in the browser only** (localStorage), so they are not shared across browsers or devices. `src/services/stories.js` is async so it can be swapped for real API calls (`GET/POST /api/stories`) later; the author must then come from the server session.
- **No booking happens on this site.** There are no prices, availability or confirmations and no payments. The booking page builds search links to Skyscanner, KAYAK, Booking.com, Expedia and Nepali airline/bus sites. Re-check the URLs in `src/data/booking.js` before launch.
- **Recommendations are editorial**, based on hand-written tags, not live popularity data.
- **Photos** load from Wikipedia at runtime by article title (`wiki` field). If an item has no photo, set a better `wiki` title or an `image` URL in `destinations.js`; a styled placeholder shows otherwise.
- Opening hours, fees, permits and flights change. Confirm locally.
