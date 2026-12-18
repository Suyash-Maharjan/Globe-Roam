import request from "supertest";
import { loadConfig } from "../config/env.js";
import { createPool } from "../config/db.js";
import { createApp } from "../app.js";
import { migrate } from "../migrate.js";
import { seedDestinationsOnce } from "../services/destinations.js";

export const ORIGIN = "http://localhost:5173";

export async function setup(overrides = {}) {
  const config = loadConfig(overrides);
  // The tests TRUNCATE tables, so refuse to run against anything that is not clearly a test database.
  if (!/test/i.test(new URL(config.databaseUrl).pathname)) {
    throw new Error("Refusing to run tests: TEST_DATABASE_URL must point to a database whose name contains 'test'.");
  }
  const pool = createPool(config.databaseUrl);
  await migrate(pool, () => {});
  const app = createApp({ pool, config });
  return { app, pool, config };
}

export async function reset(pool) {
  // DELETE (not TRUNCATE ... CASCADE): destinations reference users, and TRUNCATE CASCADE would empty them too.
  for (const t of ["reports", "contact_messages", "audit_log", "reviews", "saved_destinations", "stories", '"session"', "users"]) {
    await pool.query(`DELETE FROM ${t}`);
  }
  // Destinations are seeded once by the migration; restore the pristine seeded state for every test.
  await pool.query("DELETE FROM destinations");
  await pool.query("DELETE FROM app_meta WHERE key = 'destinations_seeded'");
  await seedDestinationsOnce(pool);
  // Most tests publish stories directly; approval-mode tests switch this on themselves.
  await setApproval(pool, false);
}

// A tiny cookie-keeping client, like one browser.
export function client(app) {
  const agent = request.agent(app);
  const wrap = (method) => (url) => agent[method](url).set("Origin", ORIGIN);
  return {
    get: wrap("get"), post: wrap("post"), put: wrap("put"), patch: wrap("patch"), delete: wrap("delete"),
    raw: agent,
  };
}

let counter = 0;
export async function signup(c, overrides = {}) {
  counter++;
  const body = { name: `Tester ${counter}`, email: `tester${counter}@example.com`, password: "correct-horse-1", ...overrides };
  const res = await c.post("/api/auth/register").send(body);
  return { res, body, user: res.body.user };
}

export const validStory = (over = {}) => ({
  title: "Three days around Phewa Lake",
  destination: "pokhara",
  category: "Personal Experience",
  summary: "A slow, honest account of three days spent walking and boating around Phewa Lake.",
  content: "We arrived in Pokhara just before sunrise and walked the lakeside path. ".repeat(6),
  coverImage: "",
  ...over,
});

export async function setApproval(pool, on) {
  await pool.query(
    "INSERT INTO app_settings (key, value) VALUES ('require_story_approval', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
    [JSON.stringify(on)]
  );
}

// Registers a user and promotes them to admin directly in the database
// (the same thing `npm run user:admin` does). There is no API to become admin.
export async function adminClient(app, pool, overrides = {}) {
  const c = client(app);
  const { body, user } = await signup(c, overrides);
  await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [user.id]);
  return { c, body, user };
}
