# Globe Roam: Nepal Travel Platform (React + Express + PostgreSQL)

A Nepal-focused travel discovery and planning site.

- **Frontend:** React 19, Vite, React Router, plain CSS, Lucide icons (`src/`)
- **Backend:** Node.js, Express 5, PostgreSQL via `pg`, bcrypt, express-session + connect-pg-simple, Zod, Helmet, CORS, rate limiting (`server/`)
- **Database:** SQL migration files in `server/migrations/`

Destinations, attractions, the trip planner and the flight/bus/hotel hand-off pages stay as frontend data and logic. Accounts, stories, saved destinations and reviews are stored in PostgreSQL.

---

## 1. Set up on Windows (VS Code)

### 1.1 Install the tools
1. **Node.js 20 or newer (LTS):** https://nodejs.org. Check with `node -v` in a new terminal.
2. **PostgreSQL 15 or newer:** https://www.postgresql.org/download/windows/ (the EDB installer).
   - Keep the default port **5432**.
   - You choose a password for the `postgres` superuser. Remember it.
   - You can skip Stack Builder at the end.
3. **VS Code:** https://code.visualstudio.com

### 1.2 Create the database and a user for the app
Open **SQL Shell (psql)** from the Start menu (press Enter to accept the defaults, then type your `postgres` password), and run:

```sql
CREATE USER globeroam WITH PASSWORD 'choose-a-password-here';
CREATE DATABASE globeroam OWNER globeroam;
CREATE DATABASE globeroam_test OWNER globeroam;   -- only needed to run the backend tests
\q
```

### 1.3 Configure the environment
In the project folder, in the VS Code terminal (PowerShell):

```powershell
copy .env.example .env
```

Open `.env` and set:
- `DATABASE_URL`: use the password you chose, e.g. `postgresql://globeroam:choose-a-password-here@localhost:5432/globeroam`
- `TEST_DATABASE_URL`: same, but ending in `/globeroam_test`
- `SESSION_SECRET`: generate one with
  ```powershell
  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
  ```
  and paste the result.

If your password contains special characters such as `@`, `#` or `/`, URL-encode them (`@` becomes `%40`).
`.env` is git-ignored. Never commit it, and never put these values in frontend code.

### 1.4 Install, migrate, run
```powershell
npm install
npm run db:migrate      # creates the tables (safe to run again; applies only new migrations)
npm run dev             # starts BOTH the API (port 4000) and the website (port 5173)
```
Open **http://localhost:5173**. Register a new account and start using it.

Run them separately if you prefer two terminals: `npm run dev:api` and `npm run dev:web`.

### 1.5 Troubleshooting
| Message | Fix |
|---|---|
| `password authentication failed` | The password in `DATABASE_URL` does not match the one you set for the `globeroam` user. |
| `ECONNREFUSED 127.0.0.1:5432` | PostgreSQL is not running. Start the "postgresql" service (Services app). |
| `relation "users" does not exist` | Run `npm run db:migrate`. |
| `Missing required environment variable` | `.env` is missing or not in the project root. |
| Site loads but login says "Cannot reach the Globe Roam server" | The API is not running. Use `npm run dev`. |
| `Too many attempts` | The login rate limit (20 per 15 minutes per IP) was hit. Wait, or restart the API in development. |
| `npm install` fails on bcrypt | Install the current Node LTS; bcrypt ships prebuilt binaries for it. |

---

## 2. Scripts
| Command | What it does |
|---|---|
| `npm run dev` | API + website together (development) |
| `npm run dev:api` / `npm run dev:web` | Only one of them |
| `npm run db:migrate` | Apply new SQL migrations |
| `npm run user:admin -- you@example.com` | Make a registered user a moderator (can reject stories) |
| `npm run test:server` | Backend tests against the **test** database |
| `npm run lint` | ESLint (frontend and backend) |
| `npm run build` | Production build of the website into `dist/` |
| `npm start` | Run the API only (production) |

---

## 3. Project structure
```
src/                    React frontend (pages, components, services, hooks)
  services/api.js       the single fetch wrapper used by every service
  services/*.js         stories, saved places, reviews, legacy import
  components/AuthProvider.jsx   restores login on refresh, exposes login/logout/profile/password
server/
  app.js                Express app (Helmet, CORS, sessions, origin check, routes, error handler)
  server.js             starts the HTTP server
  migrate.js            SQL migration runner
  migrations/           001_init.sql (tables), 002_sessions.sql
  config/               env loading and the pg pool
  controllers/ routes/ services/ middleware/ utils/
  tests/                Vitest + Supertest integration tests (real PostgreSQL)
.env.example            placeholders only
```

## 4. Database
`users`, `stories`, `saved_destinations`, `reviews`, plus `session` (express-session store) and `schema_migrations`.

- Email is unique, case-insensitively (`lower(email)` unique index).
- `stories.user_id`, `saved_destinations.user_id` and `reviews.user_id` are foreign keys with `ON DELETE CASCADE`.
- `UNIQUE (user_id, destination_id)` prevents duplicate bookmarks and duplicate reviews.
- CHECK constraints mirror the validation rules (rating 1 to 5, role, status, text lengths).
- Indexes on `stories (status, created_at)`, `stories (user_id)`, `reviews (destination_id)` and more.
- `destination_id` holds the destination **slug** (for example `pokhara`). Destinations live in `src/data/destinations.js`, which the API also imports to validate slugs, so there is one source of truth.
- The story field called `summary` in the API is the `description` column.

## 5. Security design
- **Passwords:** bcrypt (cost 12), 8 to 72 byte limit (bcrypt ignores anything longer). Hashes are never returned by the API.
- **Sessions:** `express-session` stored in PostgreSQL. The cookie is `HttpOnly`, `SameSite=Lax`, and `Secure` in production. A new session id is issued on login and registration (prevents session fixation). Sessions last 7 days and are extended while in use.
- **CSRF:** the cookie is SameSite=Lax; every state-changing request must carry an `Origin` (or `Referer`) from `CLIENT_ORIGIN`; and bodies must be JSON. Requests from other origins get `403 BAD_ORIGIN`.
- **CORS:** only the origins in `CLIENT_ORIGIN`, with credentials.
- **Helmet** headers; **rate limits:** 300 requests per 15 minutes per IP for the API and 20 per 15 minutes for login, registration and password change.
- **SQL injection:** every query is parameterised. No SQL is built from user input.
- **Authorisation:** profile, saved places and writes are keyed by the session user id, never by an id the client sends. Story and review edits and deletes check ownership in the controller **and** in the SQL `WHERE user_id = …`.
- **Password change** requires the current password and signs out every other device.
- **User content:** stories and reviews are stored as plain text and rendered by React as text nodes, so HTML and scripts typed by users are displayed literally and never executed. Image and avatar links must be `http(s)` (`javascript:` and similar are refused).
- **Login errors** are identical for an unknown email and a wrong password, and a bcrypt comparison runs either way.
- **Errors** never include stack traces or SQL. A database outage returns `503 DB_UNAVAILABLE`.
- No private credentials are in frontend code or `VITE_` variables. The only optional frontend variable, `VITE_API_URL`, is a public URL.

## 6. API summary
All paths start with `/api`. Errors look like `{ "error": { "code", "message", "fields?" } }`. Browsers send the cookie automatically.

| Method and path | Auth | Purpose |
|---|---|---|
| `GET /health` | no | Checks the database connection |
| `POST /auth/register` | no | `{ name, email, password }`. Creates the account and logs in (201) |
| `POST /auth/login` | no | `{ email, password }` |
| `POST /auth/logout` | no | Destroys the session |
| `GET /auth/me` | no | `{ user }`, or `{ user: null }` when logged out |
| `GET /profile` | yes | Own user and counts |
| `PATCH /profile` | yes | `{ name, profilePicture }`. `profilePicture` is `""`, `preset:<id>` or an http(s) URL |
| `POST /profile/password` | yes | `{ currentPassword, newPassword }` |
| `GET /stories` | no | Published stories (optional `?destination=slug&limit=`) |
| `GET /stories/mine` | yes | All of my stories, any status |
| `GET /stories/:slug` | no | One story. Drafts and rejected ones only for the author or an admin |
| `POST /stories` | yes | `{ title, destination, category, summary, content, coverImage?, status? }` |
| `PUT /stories/:slug` | owner | Same body |
| `DELETE /stories/:slug` | owner | |
| `PATCH /admin/stories/:slug/status` | admin | `{ status: draft | published | rejected }` |
| `GET /saved` | yes | My saved destinations |
| `PUT /saved/:destinationId` | yes | Save (idempotent) |
| `DELETE /saved/:destinationId` | yes | Remove |
| `GET /destinations/:id/reviews` | no | Reviews, average and count |
| `POST /destinations/:id/reviews` | yes | `{ rating 1-5, comment? }`. `409 REVIEW_EXISTS` if you already reviewed it |
| `PUT /reviews/:id` | owner | Edit |
| `DELETE /reviews/:id` | owner | Delete |

Story status: `draft`, `published`, `rejected`. People can save drafts through the API and publish or unpublish; only an admin can reject, and a rejected story stays rejected until an admin changes it. The website currently publishes straight away (there is no draft button in the form).

## 7. Migrating from the old localStorage version
Old demo accounts used an unsalted SHA-256 hash in the browser, so **they are not imported**. Register again.

If the browser still holds old stories or saved places, **My Stories** shows a collapsed "Bring over stories from the old version" panel. From it you can download a JSON backup (no passwords), load a backup from another browser, choose which stories to republish under your new account (they go through the normal server validation), and finally remove the old demo data from that browser. Nothing is imported or deleted unless you press the button.

## 8. Testing
```powershell
npm run test:server     # 27 integration tests on the test database
npm run lint
npm run build
```
`TEST_DATABASE_URL` must point to a database whose name contains `test`. The tests **empty its tables**, and refuse to run otherwise.

The tests cover registration, duplicate email, validation, login/logout, session cookies, session persistence, password change (and sign-out of other devices), protected routes, profile edits, stories (create/edit/delete, ownership between users, drafts, moderation, HTML stays inert), saved places (per user, duplicates, persistence across logins), reviews (duplicates, ownership, ratings, averages), origin/CSRF blocking, CORS, Helmet, rate limiting, SQL-injection attempts, and a database outage.

## 9. Production notes
- Build the site (`npm run build`) and either host `dist/` yourself or let Express serve it with `SERVE_STATIC=true` (single origin, simplest).
- Set `NODE_ENV=production`, a strong `SESSION_SECRET`, `CLIENT_ORIGIN=https://your-domain`, and serve over HTTPS (needed for the `Secure` cookie). Behind a proxy or platform set `TRUST_PROXY=1`.
- If the frontend and API are on different domains: set `VITE_API_URL` at build time, `CLIENT_ORIGIN` to the frontend origin, and `COOKIE_SAMESITE=none` (HTTPS required). Same-site subdomains with `lax` are safer.
- Back up the PostgreSQL database; run `npm run db:migrate` on every deploy.

## 10. Still needs external setup, and known limits
- **Password reset by email** is not included (it needs an email provider such as SMTP or Resend). Logged-in password change works.
- **Email verification** is not included for the same reason.
- **Booking:** flights, buses and hotels remain search hand-offs to external providers. There are no live prices, seats, payments or confirmations. Provider URL formats should be re-checked before launch.
- **Photos** are loaded from Wikipedia at runtime; a few destination titles may show placeholders until corrected in `src/data/destinations.js`.
- Cover and avatar images are user-supplied links to other sites (no upload storage yet; file uploads would need object storage such as S3 or Supabase Storage).
- Rate limiting is in memory per server process; use a shared store (for example Redis) if you run several instances.
- An admin is created manually with `npm run user:admin`; there is no admin dashboard yet.
