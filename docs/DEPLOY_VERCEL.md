# Deploying Globe Roam to Vercel (one project: React/Vite site + Express API)

## How it fits together
- The website is built by Vite into `dist/` and served by Vercel's CDN.
- `api/index.js` is the Vercel entry point. It builds the existing Express app once per warm function instance and exports it (`export default app`), following Vercel's current Express guide. Vercel runs the whole Express app as one Vercel Function on Fluid compute.
- `vercel.json` rewrites, in this order (real files such as `/assets/...` are always served first):
  1. `/api` and `/api/(.*)` go to the Express function (an unknown API path gets Express's JSON 404, never `index.html`).
  2. everything else except `/api` and `/api/...` goes to `/index.html`, so `/admin`, `/blog`, `/destinations/pokhara` and refreshes on any React route work.
- The browser calls `/api` on the same domain, so cookies are first-party and `VITE_API_URL` is **not** needed.
- Local development is unchanged: `npm run dev` still uses `server/server.js` and the Vite proxy. `api/index.js` is only used by Vercel.

## One-time setup
1. **Create a PostgreSQL database** that Vercel can reach (for example a Neon or Supabase database from the Vercel Marketplace). Copy two connection strings: the **pooled** one (for the website) and the **direct** one (for migrations). Hosted databases normally need `?sslmode=require` at the end.
2. **Prepare the hosted database.** If preserving the existing local `globeroam` database, follow [`DATA_MIGRATION.md`](./DATA_MIGRATION.md): take a full backup and restore it into a brand-new empty hosted database. Do **not** run migrations before that full restore; the backup includes the schema and `schema_migrations` history. If intentionally starting with an empty database, run `npm run db:migrate` against its direct connection string (never during the Vercel build). A shell `DATABASE_URL` overrides `.env`, so your local database is not touched.
3. **Import the GitHub repo** at vercel.com/new. Leave Root Directory empty (repo root). `vercel.json` sets: Framework Vite, Install `npm ci --include=dev`, Build `npm run build`, Output `dist`. Node.js version is pinned to 22.x in `package.json`.
4. **Add environment variables** (Production, and Preview if you use previews; use a *different* database for Preview):

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | pooled connection string |
   | `SESSION_SECRET` | new random string, 32+ chars: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
   | `CLIENT_ORIGIN` | exact site address, for example `https://globe-roam.vercel.app` (https, no trailing slash) |
   | `NODE_ENV` | `production` |
   | `COOKIE_SECURE` | `true` |
   | `COOKIE_SAMESITE` | `lax` |
   | `TRUST_PROXY` | `1` |
   | `DB_POOL_MAX` | optional, default 5 |

   The install command is pinned with `--include=dev`, because npm otherwise skips build tools when `NODE_ENV=production` (a documented Vercel pitfall).
5. **Deploy.** Open `https://your-site/api/health`. It should answer `{"ok":true,"database":"up"}`.
6. **Create your admin.** Register on the live site, then locally with the production string set as in step 2:
   ```powershell
   $env:DATABASE_URL="postgresql://...production..."
   npm run user:admin -- you@example.com
   Remove-Item Env:DATABASE_URL
   ```
   Log out and in again, then open `/admin`.
7. If you add a custom domain, change `CLIENT_ORIGIN` to it and redeploy. Preview deployments work automatically: on Vercel the app also trusts its own `VERCEL_URL`, `VERCEL_BRANCH_URL` and `VERCEL_PROJECT_PRODUCTION_URL` addresses (no wildcards).

## Database connections
Each function instance keeps one small pool (`max` 5, idle timeout 5 s, registered with `attachDatabasePool` from `@vercel/functions` so idle connections are closed before the instance freezes), created once at module load, never per request. Total connections can reach *instances x 5*, so use your provider's pooled endpoint and check its connection limit.

## Security notes
- No secrets are in the repository. `.env` is git-ignored; `vercel.json` holds none.
- Session cookie `globeroam.sid`: HttpOnly, Secure, SameSite=Lax. Sessions stay in PostgreSQL, so they survive cold starts and work across instances.
- The CSRF Origin check still applies, so `CLIENT_ORIGIN` must exactly match the address in the browser bar.
- `vercel.json` adds security headers for the site (nosniff, frame denial, HSTS, referrer and permissions policy). A Content-Security-Policy is **not** set for the static site yet; add one after testing it against your fonts and images.
- Rate limits are counted in memory per function instance, so on Vercel they are only a soft limit. For real protection add a rate-limit rule in Vercel Firewall (especially for `/api/auth/*` and `/api/contact`).

## If something fails
- `/api/...` returns `NOT_CONFIGURED`: an environment variable is missing or `SESSION_SECRET` is too short. Read Vercel > Logs; the line starts with `[startup]`.
- `/api/health` says database down: wrong `DATABASE_URL`, missing `?sslmode=require`, or tables not migrated.
- Login works but you are logged out on the next page: `CLIENT_ORIGIN` does not match the real address, or `COOKIE_SECURE`/`TRUST_PROXY` are missing.
- Every POST returns 403 `BAD_ORIGIN`: `CLIENT_ORIGIN` is wrong (check https and trailing slash).
- Build fails on `vite: not found`: the install command was changed; keep `npm ci --include=dev`.

## What was and was not tested
Tested locally: lint, build, 66 backend tests, `vercel build` with the official Vercel CLI (it accepted `vercel.json`, bundled the function and generated the routes), and 33 browser checks against a small simulator that applies those generated routes and calls the built function bundle. **Not tested:** a real Vercel deployment, a real HTTPS domain, a hosted PostgreSQL with SSL, cold starts under load, or preview deployments. Do these first deploy, using the checklist above.
