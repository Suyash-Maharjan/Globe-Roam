import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { ORIGIN, client, reset, setup, signup, validStory } from "./helpers.js";

let app, pool;
beforeAll(async () => ({ app, pool } = await setup()));
beforeEach(() => reset(pool));
afterAll(() => pool.end());

describe("registration and login", () => {
  it("registers a user, hashes the password and never returns the hash", async () => {
    const c = client(app);
    const { res, body } = await signup(c);
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: body.name, email: body.email, role: "user" });
    expect(JSON.stringify(res.body)).not.toMatch(/password|hash/i);
    const { rows } = await pool.query("SELECT password_hash FROM users");
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$/);
    expect(rows[0].password_hash).not.toContain(body.password);
  });

  it("rejects duplicate emails (case-insensitive)", async () => {
    await signup(client(app), { email: "dup@example.com" });
    const { res } = await signup(client(app), { email: "DUP@Example.com" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EMAIL_TAKEN");
  });

  it("rejects invalid registration input with field errors", async () => {
    const res = await client(app).post("/api/auth/register").send({ name: "A", email: "nope", password: "short" });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.fields).sort()).toEqual(["email", "name", "password"]);
  });

  it("rejects passwords longer than bcrypt's 72 bytes", async () => {
    const { res } = await signup(client(app), { password: "x".repeat(73) });
    expect(res.status).toBe(400);
    expect(res.body.error.fields.password).toBeTruthy();
  });

  it("logs in, keeps the session across requests, and logs out", async () => {
    const c = client(app);
    const { body } = await signup(c);
    await c.post("/api/auth/logout");
    expect((await c.get("/api/auth/me")).body.user).toBeNull();

    const bad = await c.post("/api/auth/login").send({ email: body.email, password: "wrong-password" });
    expect(bad.status).toBe(401);
    expect(bad.body.error.message).toBe("Incorrect email or password.");
    const unknown = await c.post("/api/auth/login").send({ email: "ghost@example.com", password: "whatever-1" });
    expect(unknown.body.error.message).toBe(bad.body.error.message); // no account enumeration

    const ok = await c.post("/api/auth/login").send({ email: body.email.toUpperCase(), password: body.password });
    expect(ok.status).toBe(200);
    expect((await c.get("/api/auth/me")).body.user.email).toBe(body.email); // "refresh"
    await c.post("/api/auth/logout");
    expect((await c.get("/api/auth/me")).body.user).toBeNull();
    expect((await c.get("/api/profile")).status).toBe(401);
  });

  it("issues a fresh session id on login (no fixation) with a hardened cookie", async () => {
    const c = client(app);
    const { body } = await signup(c);
    const first = (await c.raw.post("/api/auth/login").set("Origin", ORIGIN).send({ email: body.email, password: body.password })).headers["set-cookie"][0];
    const second = (await client(app).post("/api/auth/login").send({ email: body.email, password: body.password })).headers["set-cookie"][0];
    expect(first.split(";")[0]).not.toBe(second.split(";")[0]);
    expect(first).toMatch(/HttpOnly/i);
    expect(first).toMatch(/SameSite=Lax/i);
    const rows = await pool.query('SELECT sid FROM "session"');
    expect(rows.rowCount).toBeGreaterThan(0); // sessions live in PostgreSQL
  });
});

describe("security middleware", () => {
  it("blocks state-changing requests from untrusted or missing origins", async () => {
    const evil = await request(app).post("/api/auth/register").set("Origin", "https://evil.example").send({ name: "Eve Evil", email: "e@example.com", password: "password-123" });
    expect(evil.status).toBe(403);
    expect(evil.body.error.code).toBe("BAD_ORIGIN");
    const none = await request(app).post("/api/auth/logout");
    expect(none.status).toBe(403);
    expect((await pool.query("SELECT 1 FROM users")).rowCount).toBe(0);
  });

  it("requires JSON bodies and rejects malformed JSON", async () => {
    const form = await request(app).post("/api/auth/login").set("Origin", ORIGIN).type("form").send("email=a&password=b");
    expect(form.status).toBe(415);
    const bad = await request(app).post("/api/auth/login").set("Origin", ORIGIN).set("Content-Type", "application/json").send("{oops");
    expect(bad.status).toBe(400);
  });

  it("sends Helmet headers and allows CORS only for the configured origin", async () => {
    const res = await request(app).get("/api/auth/me").set("Origin", ORIGIN);
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["access-control-allow-origin"]).toBe(ORIGIN);
    expect(res.headers["access-control-allow-credentials"]).toBe("true");
    const other = await request(app).get("/api/auth/me").set("Origin", "https://evil.example");
    expect(other.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("rate-limits login attempts", async () => {
    const limited = await setup({ rateAuth: 3 });
    try {
      const c = client(limited.app);
      const codes = [];
      for (let i = 0; i < 5; i++) codes.push((await c.post("/api/auth/login").send({ email: "a@example.com", password: "nope-nope" })).status);
      expect(codes).toEqual([401, 401, 401, 429, 429]);
    } finally {
      await limited.pool.end();
    }
  });

  it("is safe against SQL injection in credentials and params", async () => {
    const c = client(app);
    await signup(c, { email: "safe@example.com" });
    const res = await client(app).post("/api/auth/login").send({ email: "safe@example.com", password: "' OR '1'='1" });
    expect(res.status).toBe(401);
    const s = await client(app).get("/api/stories/x'; DROP TABLE users;--");
    expect(s.status).toBe(404);
    expect((await pool.query("SELECT 1 FROM users")).rowCount).toBe(1);
  });
});

describe("profile", () => {
  it("requires login", async () => {
    const c = client(app);
    expect((await c.get("/api/profile")).status).toBe(401);
    expect((await c.patch("/api/profile").send({ name: "Someone" })).status).toBe(401);
    expect((await c.post("/api/profile/password").send({})).status).toBe(401);
  });

  it("updates name and picture, with validation, and ignores attempts to change email/role/id", async () => {
    const c = client(app);
    const { user } = await signup(c);
    const res = await c.patch("/api/profile").send({ name: "  New   Name ", profilePicture: "preset:forest", email: "hacker@example.com", role: "admin", id: "00000000-0000-0000-0000-000000000000" });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ name: "New Name", profilePicture: "preset:forest", email: user.email, role: "user", id: user.id });
    expect((await c.get("/api/profile")).body.stats).toEqual({ stories: 0, saved: 0, reviews: 0 });

    for (const bad of [{ name: "X" }, { name: "Valid Name", profilePicture: "javascript:alert(1)" }, { name: "Valid Name", profilePicture: "preset:nope" }]) {
      expect((await c.patch("/api/profile").send(bad)).status).toBe(400);
    }
    expect((await c.patch("/api/profile").send({ name: "Valid Name", profilePicture: "https://example.com/me.png" })).body.user.profilePicture).toBe("https://example.com/me.png");
  });

  it("changes the password, requires the current one, and signs out other devices", async () => {
    const a = client(app);
    const { body } = await signup(a);
    const b = client(app);
    await b.post("/api/auth/login").send({ email: body.email, password: body.password });
    expect((await b.get("/api/profile")).status).toBe(200);

    const wrong = await a.post("/api/profile/password").send({ currentPassword: "not-it-at-all", newPassword: "brand-new-pass-1" });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.fields.currentPassword).toBeTruthy();
    expect((await a.post("/api/profile/password").send({ currentPassword: body.password, newPassword: body.password })).status).toBe(400);
    expect((await a.post("/api/profile/password").send({ currentPassword: body.password, newPassword: "short" })).status).toBe(400);

    const ok = await a.post("/api/profile/password").send({ currentPassword: body.password, newPassword: "brand-new-pass-1" });
    expect(ok.status).toBe(200);
    expect((await a.get("/api/profile")).status).toBe(200); // this device stays signed in
    expect((await b.get("/api/profile")).status).toBe(401); // the other one does not

    const fresh = client(app);
    expect((await fresh.post("/api/auth/login").send({ email: body.email, password: body.password })).status).toBe(401);
    expect((await fresh.post("/api/auth/login").send({ email: body.email, password: "brand-new-pass-1" })).status).toBe(200);
  });
});

describe("stories", () => {
  it("lets a logged-in user publish, and anyone read, a story with the author's name", async () => {
    const c = client(app);
    const { user } = await signup(c);
    const created = await c.post("/api/stories").send(validStory());
    expect(created.status).toBe(201);
    const story = created.body.story;
    expect(story).toMatchObject({ status: "published", authorName: user.name, authorId: user.id, destination: "pokhara" });
    expect(story.slug).toMatch(/^three-days-around-phewa-lake-[a-z0-9]{5}$/);
    expect(story.createdAt).toBeTruthy();

    const anon = client(app);
    const list = await anon.get("/api/stories");
    expect(list.body.stories).toHaveLength(1);
    expect(list.body.stories[0].content).toBeUndefined(); // list stays light
    const one = await anon.get(`/api/stories/${story.slug}`);
    expect(one.status).toBe(200);
    expect(one.body.story.content).toContain("Pokhara");
    expect((await anon.get("/api/stories?destination=kathmandu")).body.stories).toHaveLength(0);
  });

  it("requires login to write, and validates every field", async () => {
    expect((await client(app).post("/api/stories").send(validStory())).status).toBe(401);
    const c = client(app);
    await signup(c);
    const res = await c.post("/api/stories").send({ title: "Hi", destination: "mars", category: "Nope", summary: "short", content: "tiny", coverImage: "javascript:alert(1)" });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.fields).sort()).toEqual(["category", "content", "coverImage", "summary", "title"]);
    // The destination is checked against the destinations table.
    const unknown = await c.post("/api/stories").send(validStory({ destination: "mars" }));
    expect(unknown.status).toBe(400);
    expect(unknown.body.error.fields.destination).toBeTruthy();
    expect((await pool.query("SELECT 1 FROM stories")).rowCount).toBe(0);
  });

  it("stores HTML/script as inert plain text (never interpreted server-side)", async () => {
    const c = client(app);
    await signup(c);
    const payload = '<script>alert("x")</script><img src=x onerror=alert(1)> ' + "text ".repeat(50);
    const res = await c.post("/api/stories").send(validStory({ content: payload }));
    expect(res.status).toBe(201);
    expect(res.body.story.content).toContain("<script>"); // stored as text; React renders it as text, never as HTML
    const raw = await client(app).get(`/api/stories/${res.body.story.slug}`);
    expect(raw.headers["content-type"]).toMatch(/application\/json/);
    expect(raw.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("lets only the owner edit or delete; other users and anonymous get 403/401", async () => {
    const owner = client(app);
    await signup(owner);
    const slug = (await owner.post("/api/stories").send(validStory())).body.story.slug;

    const other = client(app);
    await signup(other);
    expect((await other.put(`/api/stories/${slug}`).send(validStory({ title: "Hijacked title here" }))).status).toBe(403);
    expect((await other.delete(`/api/stories/${slug}`)).status).toBe(403);
    expect((await client(app).put(`/api/stories/${slug}`).send(validStory())).status).toBe(401);
    expect((await client(app).delete(`/api/stories/${slug}`)).status).toBe(401);
    expect((await owner.get(`/api/stories/${slug}`)).body.story.title).toBe("Three days around Phewa Lake");

    const edited = await owner.put(`/api/stories/${slug}`).send(validStory({ title: "Edited title for the story" }));
    expect(edited.status).toBe(200);
    expect(edited.body.story.title).toBe("Edited title for the story");
    expect(edited.body.story.slug).toBe(slug);
    expect(new Date(edited.body.story.updatedAt).getTime()).toBeGreaterThanOrEqual(new Date(edited.body.story.createdAt).getTime());

    expect((await owner.delete(`/api/stories/${slug}`)).status).toBe(200);
    expect((await owner.get(`/api/stories/${slug}`)).status).toBe(404);
    expect((await owner.delete(`/api/stories/${slug}`)).status).toBe(404);
  });

  it("hides drafts from other people, lists all of my stories, and supports moderation", async () => {
    const author = client(app);
    await signup(author);
    const draft = (await author.post("/api/stories").send(validStory({ status: "draft" }))).body.story;
    const pub = (await author.post("/api/stories").send(validStory({ title: "A published story title" }))).body.story;

    expect((await client(app).get(`/api/stories/${draft.slug}`)).status).toBe(404);
    expect((await client(app).get("/api/stories")).body.stories.map((s) => s.slug)).toEqual([pub.slug]);
    expect((await author.get(`/api/stories/${draft.slug}`)).status).toBe(200);
    expect((await author.get("/api/stories/mine")).body.stories).toHaveLength(2);
    expect((await client(app).get("/api/stories/mine")).status).toBe(401);

    // Moderation: normal users cannot, admins can; a rejected story cannot be re-published by its author.
    expect((await author.patch(`/api/admin/stories/${pub.slug}/status`).send({ status: "rejected" })).status).toBe(403);
    const admin = client(app);
    const { body } = await signup(admin);
    await pool.query("UPDATE users SET role='admin' WHERE email=$1", [body.email]);
    expect((await admin.patch(`/api/admin/stories/${pub.slug}/status`).send({ status: "rejected" })).body.story.status).toBe("rejected");
    expect((await client(app).get(`/api/stories/${pub.slug}`)).status).toBe(404);
    const retry = await author.put(`/api/stories/${pub.slug}`).send(validStory({ title: "A published story title", status: "published" }));
    expect(retry.body.story.status).toBe("rejected");
  });

  it("deletes a user's stories, bookmarks and reviews with the account (FK cascade)", async () => {
    const c = client(app);
    const { user } = await signup(c);
    await c.post("/api/stories").send(validStory());
    await c.put("/api/saved/pokhara");
    await c.post("/api/destinations/pokhara/reviews").send({ rating: 5, comment: "Lovely" });
    await pool.query("DELETE FROM users WHERE id=$1", [user.id]);
    for (const t of ["stories", "saved_destinations", "reviews"]) expect((await pool.query(`SELECT 1 FROM ${t}`)).rowCount).toBe(0);
    expect((await c.get("/api/auth/me")).body.user).toBeNull(); // stale session cookie is ignored
  });
});

describe("saved destinations", () => {
  it("saves idempotently, lists, removes, and keeps lists per user", async () => {
    const a = client(app);
    await signup(a);
    expect((await a.put("/api/saved/pokhara")).status).toBe(200);
    expect((await a.put("/api/saved/pokhara")).status).toBe(200); // no duplicate
    await a.put("/api/saved/everest");
    expect((await a.get("/api/saved")).body.saved.map((s) => s.destinationId).sort()).toEqual(["everest", "pokhara"]);
    expect((await pool.query("SELECT 1 FROM saved_destinations")).rowCount).toBe(2);

    const b = client(app);
    await signup(b);
    expect((await b.get("/api/saved")).body.saved).toEqual([]);
    await b.delete("/api/saved/pokhara"); // cannot touch A's bookmark
    expect((await a.get("/api/saved")).body.saved).toHaveLength(2);

    expect((await a.delete("/api/saved/pokhara")).body.saved).toBe(false);
    expect((await a.get("/api/saved")).body.saved.map((s) => s.destinationId)).toEqual(["everest"]);
  });

  it("persists across logout/login and devices, and rejects bad input", async () => {
    const a = client(app);
    const { body } = await signup(a);
    await a.put("/api/saved/lumbini");
    await a.post("/api/auth/logout");
    expect((await a.get("/api/saved")).status).toBe(401);
    const phone = client(app);
    await phone.post("/api/auth/login").send({ email: body.email, password: body.password });
    expect((await phone.get("/api/saved")).body.saved[0].destinationId).toBe("lumbini");

    expect((await phone.put("/api/saved/atlantis")).status).toBe(404);
    expect((await client(app).put("/api/saved/pokhara")).status).toBe(401);
  });
});

describe("reviews", () => {
  it("creates, lists with author and summary, edits and deletes my review", async () => {
    const a = client(app);
    const { user } = await signup(a);
    const created = await a.post("/api/destinations/pokhara/reviews").send({ rating: 4, comment: "  Great lake views  " });
    expect(created.status).toBe(201);
    expect(created.body.review).toMatchObject({ rating: 4, comment: "Great lake views", authorName: user.name });

    const b = client(app);
    await signup(b);
    await b.post("/api/destinations/pokhara/reviews").send({ rating: 5 });
    const list = await client(app).get("/api/destinations/pokhara/reviews");
    expect(list.body.reviews).toHaveLength(2);
    expect(list.body.summary).toEqual({ count: 2, average: 4.5 });

    const id = created.body.review.id;
    const edited = await a.put(`/api/reviews/${id}`).send({ rating: 3, comment: "Crowded now" });
    expect(edited.body.review).toMatchObject({ rating: 3, comment: "Crowded now" });
    expect((await a.delete(`/api/reviews/${id}`)).status).toBe(200);
    expect((await client(app).get("/api/destinations/pokhara/reviews")).body.reviews).toHaveLength(1);
  });

  it("rejects duplicates, bad ratings, unknown destinations; blocks other users' edits", async () => {
    const a = client(app);
    await signup(a);
    const first = await a.post("/api/destinations/everest/reviews").send({ rating: 5, comment: "Wow" });
    const dup = await a.post("/api/destinations/everest/reviews").send({ rating: 1 });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe("REVIEW_EXISTS");

    for (const rating of [0, 6, 2.5, "5", null]) expect((await a.post("/api/destinations/lumbini/reviews").send({ rating })).status).toBe(400);
    expect((await a.post("/api/destinations/lumbini/reviews").send({ rating: 3, comment: "x".repeat(1501) })).status).toBe(400);
    expect((await a.post("/api/destinations/atlantis/reviews").send({ rating: 3 })).status).toBe(404);
    expect((await client(app).post("/api/destinations/everest/reviews").send({ rating: 3 })).status).toBe(401);

    const b = client(app);
    await signup(b);
    const id = first.body.review.id;
    expect((await b.put(`/api/reviews/${id}`).send({ rating: 1 })).status).toBe(403);
    expect((await b.delete(`/api/reviews/${id}`)).status).toBe(403);
    expect((await b.delete("/api/reviews/not-a-uuid")).status).toBe(404);
    expect((await a.get("/api/destinations/everest/reviews")).body.reviews[0].rating).toBe(5);
  });
});

describe("database failure handling", () => {
  it("returns 503 JSON (no stack, no SQL) when PostgreSQL is unreachable", async () => {
    const broken = await setup({ databaseUrl: "postgresql://globeroam:x@localhost:5999/nothing" }).catch(() => null);
    // setup() migrates, which fails on a dead port; build the app without migrating instead.
    expect(broken).toBeNull();
    const { loadConfig } = await import("../config/env.js");
    const { createPool } = await import("../config/db.js");
    const { createApp } = await import("../app.js");
    const cfg = loadConfig({ databaseUrl: "postgresql://globeroam:x@localhost:5999/nothing" });
    const deadPool = createPool(cfg.databaseUrl);
    const dead = createApp({ pool: deadPool, config: cfg });
    try {
      const health = await request(dead).get("/api/health");
      expect(health.status).toBe(503);
      expect(health.body.error.code).toBe("DB_UNAVAILABLE");
      const stories = await request(dead).get("/api/stories");
      expect(stories.status).toBe(503);
      const login = await request(dead).post("/api/auth/login").set("Origin", ORIGIN).send({ email: "a@example.com", password: "password-1" });
      expect(login.status).toBe(503);
      expect(JSON.stringify(login.body)).not.toMatch(/ECONNREFUSED|SELECT|stack/);
    } finally {
      await deadPool.end();
    }
  });

  it("health check reports the database as up", async () => {
    expect((await request(app).get("/api/health")).body).toEqual({ ok: true, database: "up" });
  });

  it("returns JSON 404 for unknown endpoints", async () => {
    const res = await request(app).get("/api/nothing-here");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});
