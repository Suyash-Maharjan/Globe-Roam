import request from "supertest";
import { loadConfig } from "../config/env.js";
import { createPool } from "../config/db.js";
import { createApp } from "../app.js";
import { migrate } from "../migrate.js";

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
  await pool.query('TRUNCATE users, stories, saved_destinations, reviews, "session" RESTART IDENTITY CASCADE');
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
