import { loadConfig } from "./config/env.js";
import { createPool } from "./config/db.js";
import { createApp } from "./app.js";

const config = loadConfig();
const pool = createPool(config.databaseUrl);
const app = createApp({ pool, config });

const server = app.listen(config.port, () => {
  console.log(`Globe Roam API listening on http://localhost:${config.port}`);
});

// Warn early (but keep running) if the database is not reachable or not migrated.
pool
  .query("SELECT 1 FROM users LIMIT 1")
  .then(() => console.log("Database connection OK"))
  .catch((err) => {
    const hint = err.code === "42P01" ? "Tables are missing: run `npm run db:migrate`." : "Check DATABASE_URL and that PostgreSQL is running.";
    console.error(`[db] ${err.code || ""} ${err.message}\n     ${hint}`);
  });

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => server.close(() => pool.end().finally(() => process.exit(0))));
}
