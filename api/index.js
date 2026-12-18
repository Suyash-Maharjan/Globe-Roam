// Vercel entry point. Vercel runs this file as ONE function and every /api/* request is rewritten
// to it (see vercel.json). The Express app is built once per warm instance and reused, so the
// database pool is shared across requests instead of being created for each one.
//
// Local development does not use this file: `npm run dev` runs server/server.js as before.
import { loadConfig } from "../server/config/env.js";
import { createPool } from "../server/config/db.js";
import { createApp } from "../server/app.js";

let app;
try {
  const config = loadConfig();
  const pool = createPool(config.databaseUrl);
  app = createApp({ pool, config });
} catch (err) {
  // Missing or invalid environment variables. Log the real reason (visible in Vercel runtime logs),
  // but never show it to visitors. Every /api request gets a clean JSON error, not HTML.
  console.error("[startup] API could not start:", err.message);
  app = (_req, res) => {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ error: { code: "NOT_CONFIGURED", message: "The server is not configured correctly. Check the Vercel environment variables and logs." } }));
  };
}

export default app;
