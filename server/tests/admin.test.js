import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { ORIGIN, adminClient, client, reset, setApproval, setup, signup, validStory } from "./helpers.js";
import { seedDestinations } from "../../src/data/destinations.js";
import { destinationSchema } from "../utils/validation.js";
import { buildAdminRoutes } from "../routes/admin.js";

let app, pool;
beforeAll(async () => ({ app, pool } = await setup()));
beforeEach(() => reset(pool));
afterAll(() => pool.end());

const UUID0 = "00000000-0000-0000-0000-000000000000";
// A complete, valid destination body for create/update tests.
const newDest = (over = {}) => ({
  slug: "test-valley", name: "Test Valley", province: "Gandaki", region: "Hill", categories: ["nature", "trekking"],
  wiki: "", image: "", tagline: "A quiet valley for testing.", short: "A quiet valley used by the automated tests.",
  overview: ["This valley exists only in the test database and has a long enough paragraph."],
  bestTime: "Spring.", getThere: "By road.", airport: "pkr", tips: ["Bring water."],
  attractions: [{ id: "test-view", name: "Test viewpoint", desc: "A viewpoint with a wide view of the test valley.", tags: ["nature"], cost: 1, slots: 1 }],
  activities: [], ...over,
});

describe("access control: /api/admin", () => {
  // Walks the real admin router so a route added later without protection is caught automatically.
  const adminRoutes = [];
  for (const layer of buildAdminRoutes({ pool: null }).stack) {
    for (const m of Object.keys(layer.route.methods)) adminRoutes.push([m, layer.route.path.replace(/:\w+/g, "x")]);
  }

  it("covers every admin route (sanity)", () => {
    expect(adminRoutes.length).toBeGreaterThan(20);
  });

  it("anonymous requests get 401 on EVERY admin endpoint", async () => {
    for (const [method, path] of adminRoutes) {
      const res = await request(app)[method](`/api/admin${path}`).set("Origin", ORIGIN).send({});
      expect([method, path, res.status]).toEqual([method, path, 401]);
    }
  });

  it("normal users get 403 on EVERY admin endpoint", async () => {
    const c = client(app);
    await signup(c);
    for (const [method, path] of adminRoutes) {
      const res = await c[method](`/api/admin${path}`).send({});
      expect([method, path, res.status]).toEqual([method, path, 403]);
    }
  });

  it("a user cannot grant themselves admin through any profile or registration field", async () => {
    const c = client(app);
    const { res } = await signup(c, { role: "admin", isActive: true });
    expect(res.body.user.role).toBe("user");
    await c.patch("/api/profile").send({ name: "Still User", role: "admin" });
    expect((await c.get("/api/admin/overview")).status).toBe(403);
    expect((await c.get("/api/profile")).body.user.role).toBe("user");
  });

  it("admins can use admin endpoints; the SPA role check is not the only guard", async () => {
    const { c } = await adminClient(app, pool);
    expect((await c.get("/api/admin/overview")).status).toBe(200);
  });
});

describe("overview statistics come from the database", () => {
  it("shows zeros and empty lists on an empty system, then real counts", async () => {
    const { c, user } = await adminClient(app, pool);
    const empty = (await c.get("/api/admin/overview")).body;
    expect(empty.totals).toMatchObject({ users: 1, publishedStories: 0, pendingStories: 0, reviews: 0, reports: 0, openReports: 0, destinations: 14, newMessages: 0 });
    expect(empty.recentStories).toEqual([]);
    expect(empty.pendingStories).toEqual([]);

    const u = client(app);
    await signup(u);
    await setApproval(pool, true);
    await u.post("/api/stories").send(validStory()); // pending
    await setApproval(pool, false);
    await u.post("/api/stories").send(validStory({ title: "A published story title" }));
    await u.post("/api/destinations/pokhara/reviews").send({ rating: 4, comment: "Nice" });
    await client(app).post("/api/contact").send({ name: "Visitor", email: "v@example.com", subject: "Hello there", message: "A message that is long enough." });

    const full = (await c.get("/api/admin/overview")).body;
    expect(full.totals).toMatchObject({ users: 2, publishedStories: 1, pendingStories: 1, reviews: 1, averageRating: 4, newMessages: 1 });
    expect(full.pendingStories).toHaveLength(1);
    expect(full.recentStories[0].title).toBe("A published story title");
    expect(full.recentUsers[0].id).not.toBe(user.id); // newest first
    expect(full.signupsByDay.reduce((n, d) => n + d.n, 0)).toBe(2);
    expect(full.ratingDistribution.find((r) => r.rating === 4).count).toBe(1);
  });
});

describe("user management", () => {
  it("searches, filters, paginates and never exposes password hashes", async () => {
    const { c } = await adminClient(app, pool, { name: "Admin Person", email: "boss@example.com" });
    for (let i = 0; i < 5; i++) await signup(client(app), { name: `Traveller ${i}`, email: `trav${i}@example.com` });
    await signup(client(app), { name: "Sita Sharma", email: "sita@example.com" });

    const all = (await c.get("/api/admin/users?pageSize=4")).body;
    expect(all.total).toBe(7);
    expect(all.users).toHaveLength(4);
    expect((await c.get("/api/admin/users?pageSize=4&page=2")).body.users).toHaveLength(3);
    expect((await c.get("/api/admin/users?search=sita")).body.users.map((u) => u.email)).toEqual(["sita@example.com"]);
    expect((await c.get("/api/admin/users?search=TRAV3@")).body.total).toBe(1);
    expect((await c.get("/api/admin/users?search=%25")).body.total).toBe(0); // % is literal, not a wildcard
    expect((await c.get("/api/admin/users?role=admin")).body.users.map((u) => u.email)).toEqual(["boss@example.com"]);
    expect((await c.get("/api/admin/users?status=inactive")).body.total).toBe(0);

    const detail = await c.get(`/api/admin/users/${all.users[0].id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.user).toHaveProperty("publishedStories");
    expect((await c.get(`/api/admin/users/${UUID0}`)).status).toBe(404);
    expect((await c.get("/api/admin/users/not-a-uuid")).status).toBe(404);

    // 16. nothing sensitive anywhere in user-bearing responses
    const blob = JSON.stringify([all, detail.body, (await c.get("/api/admin/overview")).body, (await c.get("/api/auth/me")).body]);
    expect(blob).not.toMatch(/password|hash|\$2[aby]\$|secret/i);
  });

  it("counts published stories per user", async () => {
    const { c } = await adminClient(app, pool);
    const u = client(app);
    const { user } = await signup(u);
    await u.post("/api/stories").send(validStory());
    await u.post("/api/stories").send(validStory({ title: "Second published story", status: "draft" }));
    const row = (await c.get(`/api/admin/users?search=${user.email}`)).body.users[0];
    expect(row).toMatchObject({ publishedStories: 1, totalStories: 2 });
    expect((await c.get(`/api/admin/users/${user.id}`)).body.user.storiesByStatus).toEqual({ published: 1, draft: 1 });
  });

  it("deactivates and reactivates accounts; deactivated users lose access immediately", async () => {
    const { c } = await adminClient(app, pool);
    const u = client(app);
    const { body, user } = await signup(u);
    expect((await u.get("/api/profile")).status).toBe(200);

    const off = await c.patch(`/api/admin/users/${user.id}/status`).send({ isActive: false });
    expect(off.status).toBe(200);
    expect(off.body.user.isActive).toBe(false);

    // 14. the existing session stops working at once, protected features refuse
    expect((await u.get("/api/profile")).status).toBe(401);
    expect((await u.post("/api/stories").send(validStory())).status).toBe(401);
    expect((await u.put("/api/saved/pokhara")).status).toBe(401);
    expect((await u.post("/api/destinations/pokhara/reviews").send({ rating: 5 })).status).toBe(401);
    expect((await u.get("/api/auth/me")).body.user).toBeNull();
    // and they cannot log back in
    const login = await client(app).post("/api/auth/login").send({ email: body.email, password: body.password });
    expect(login.status).toBe(403);
    expect(login.body.error.code).toBe("ACCOUNT_DISABLED");
    // a wrong password still looks like a normal failure (no account probing)
    expect((await client(app).post("/api/auth/login").send({ email: body.email, password: "nope-nope-1" })).status).toBe(401);
    expect((await pool.query(`SELECT 1 FROM "session" WHERE sess ->> 'userId' = $1`, [user.id])).rowCount).toBe(0);

    const on = await c.patch(`/api/admin/users/${user.id}/status`).send({ isActive: true });
    expect(on.body.user.isActive).toBe(true);
    expect((await client(app).post("/api/auth/login").send({ email: body.email, password: body.password })).status).toBe(200);
    expect((await c.patch(`/api/admin/users/${user.id}/status`).send({ isActive: "no" })).status).toBe(400);
  });

  it("protects the last active administrator and the admin's own account", async () => {
    const { c, user } = await adminClient(app, pool);
    // alone: cannot be disabled
    const alone = await c.patch(`/api/admin/users/${user.id}/status`).send({ isActive: false });
    expect(alone.status).toBe(409);
    expect(alone.body.error.code).toBe("LAST_ADMIN");

    // with a second admin: still cannot disable yourself
    const second = await adminClient(app, pool);
    const self = await c.patch(`/api/admin/users/${user.id}/status`).send({ isActive: false });
    expect(self.body.error.code).toBe("SELF_DEACTIVATE");
    // but can disable the other one
    expect((await c.patch(`/api/admin/users/${second.user.id}/status`).send({ isActive: false })).status).toBe(200);
    expect((await second.c.get("/api/admin/overview")).status).toBe(401);
    // the remaining admin is now the last one again
    expect((await c.patch(`/api/admin/users/${user.id}/status`).send({ isActive: false })).body.error.code).toBe("LAST_ADMIN");
    expect((await pool.query("SELECT is_active FROM users WHERE id=$1", [user.id])).rows[0].is_active).toBe(true);
  });
});

describe("blog moderation", () => {
  it("sends new stories to pending when approval is required, and admins can approve", async () => {
    await setApproval(pool, true);
    const { c } = await adminClient(app, pool);
    const author = client(app);
    await signup(author);
    const created = await author.post("/api/stories").send(validStory());
    const slug = created.body.story.slug;
    expect(created.body.story.status).toBe("pending");

    // pending is NOT public
    const anon = client(app);
    expect((await anon.get(`/api/stories/${slug}`)).status).toBe(404);
    expect((await anon.get("/api/stories")).body.stories).toEqual([]);
    expect((await author.get(`/api/stories/${slug}`)).status).toBe(200); // the author can see it

    // admin sees the full article, author info and pending counts
    const list = (await c.get("/api/admin/stories?status=pending")).body;
    expect(list.total).toBe(1);
    expect(list.counts.pending).toBe(1);
    expect(list.stories[0].author.email).toMatch(/@example\.com$/);
    const full = (await c.get(`/api/admin/stories/${slug}`)).body.story;
    expect(full.content).toContain("Pokhara");

    // approve -> appears on the public Blog API
    const approved = await c.patch(`/api/admin/stories/${slug}/status`).send({ status: "published" });
    expect(approved.body.story.status).toBe("published");
    const pub = (await anon.get("/api/stories")).body.stories;
    expect(pub.map((s) => s.slug)).toEqual([slug]);
    expect((await anon.get(`/api/stories/${slug}`)).status).toBe(200);
  });

  it("rejects with a note, keeps rejected/draft private, and can return a story to draft", async () => {
    await setApproval(pool, true);
    const { c } = await adminClient(app, pool);
    const author = client(app);
    await signup(author);
    const slug = (await author.post("/api/stories").send(validStory())).body.story.slug;

    const rej = await c.patch(`/api/admin/stories/${slug}/status`).send({ status: "rejected", note: "Please add more detail." });
    expect(rej.body.story).toMatchObject({ status: "rejected", moderationNote: "Please add more detail." });
    expect((await client(app).get(`/api/stories/${slug}`)).status).toBe(404);
    expect((await client(app).get("/api/stories")).body.stories).toEqual([]);
    // the author sees why
    expect((await author.get("/api/stories/mine")).body.stories[0].moderationNote).toBe("Please add more detail.");
    // the author cannot re-publish a rejected story by editing it
    const retry = await author.put(`/api/stories/${slug}`).send(validStory());
    expect(retry.body.story.status).toBe("rejected");

    const draft = await c.patch(`/api/admin/stories/${slug}/status`).send({ status: "draft" });
    expect(draft.body.story.status).toBe("draft");
    expect((await client(app).get(`/api/stories/${slug}`)).status).toBe(404);
    // now the author may edit and resubmit, which goes back to pending
    expect((await author.put(`/api/stories/${slug}`).send(validStory())).body.story.status).toBe("pending");
    expect((await c.patch(`/api/admin/stories/${slug}/status`).send({ status: "bogus" })).status).toBe(400);
    expect((await c.patch(`/api/admin/stories/nope/status`).send({ status: "published" })).status).toBe(404);
  });

  it("searches and filters stories, and a normal user still cannot moderate or edit others' stories", async () => {
    const { c } = await adminClient(app, pool);
    const a = client(app);
    await signup(a, { name: "Maya Gurung", email: "maya@example.com" });
    const slugA = (await a.post("/api/stories").send(validStory({ title: "Poon Hill sunrise notes", destination: "annapurna" }))).body.story.slug;
    const b = client(app);
    await signup(b);
    await b.post("/api/stories").send(validStory({ title: "Lumbini in the rain", destination: "lumbini" }));

    expect((await c.get("/api/admin/stories?search=maya")).body.stories.map((s) => s.slug)).toEqual([slugA]);
    expect((await c.get("/api/admin/stories?search=poon")).body.total).toBe(1);
    expect((await c.get("/api/admin/stories?destination=lumbini")).body.total).toBe(1);
    expect((await c.get("/api/admin/stories")).body.total).toBe(2);

    expect((await b.patch(`/api/admin/stories/${slugA}/status`).send({ status: "rejected" })).status).toBe(403);
    expect((await b.put(`/api/stories/${slugA}`).send(validStory())).status).toBe(403);
    expect((await b.delete(`/api/stories/${slugA}`)).status).toBe(403);
    // even an admin edits only through moderation, not by rewriting another person's text
    expect((await c.put(`/api/stories/${slugA}`).send(validStory())).status).toBe(403);
  });

  it("removes inappropriate published stories (audited)", async () => {
    const { c, user } = await adminClient(app, pool);
    const a = client(app);
    await signup(a);
    const slug = (await a.post("/api/stories").send(validStory())).body.story.slug;
    expect((await c.delete(`/api/admin/stories/${slug}`)).status).toBe(200);
    expect((await client(app).get(`/api/stories/${slug}`)).status).toBe(404);
    expect((await c.delete(`/api/admin/stories/${slug}`)).status).toBe(404);
    const log = (await c.get("/api/admin/audit-log")).body.entries;
    expect(log[0]).toMatchObject({ action: "story.remove", targetId: slug, adminId: user.id });
  });

  it("admin submissions publish directly; the approval setting can be switched", async () => {
    const { c } = await adminClient(app, pool);
    await setApproval(pool, true);
    expect((await c.get("/api/admin/settings")).body.settings.requireStoryApproval).toBe(true);
    expect((await c.post("/api/stories").send(validStory())).body.story.status).toBe("published");
    expect((await c.put("/api/admin/settings").send({ requireStoryApproval: false })).body.settings.requireStoryApproval).toBe(false);
    const u = client(app);
    await signup(u);
    expect((await u.post("/api/stories").send(validStory({ title: "Now published right away" }))).body.story.status).toBe("published");
    expect((await c.put("/api/admin/settings").send({ requireStoryApproval: "yes" })).status).toBe(400);
  });
});

describe("destination management", () => {
  it("seeded every original destination, unchanged, and serves them publicly", async () => {
    const list = (await client(app).get("/api/destinations")).body.destinations;
    expect(list.map((d) => d.slug)).toEqual(seedDestinations.map((d) => d.slug));
    for (const seed of seedDestinations) {
      const got = list.find((d) => d.slug === seed.slug);
      expect(got).toEqual(JSON.parse(JSON.stringify(seed))); // nothing lost in the migration
    }
    expect(list[0]).not.toHaveProperty("isActive");
  });

  it("the seed data satisfies the admin validation rules", () => {
    for (const d of seedDestinations) {
      const r = destinationSchema.safeParse(d);
      expect([d.slug, r.success ? "ok" : JSON.stringify(r.error.issues.slice(0, 2))]).toEqual([d.slug, "ok"]);
    }
  });

  it("creates, edits, deactivates and reactivates; edits do not break the detail data", async () => {
    const { c } = await adminClient(app, pool);
    const created = await c.post("/api/admin/destinations").send(newDest());
    expect(created.status).toBe(201);
    expect(created.body.destination.airport).toBe("PKR");
    expect((await c.post("/api/admin/destinations").send(newDest())).status).toBe(409); // slug taken

    const pub = (slug) => client(app).get("/api/destinations").then((r) => r.body.destinations.find((d) => d.slug === slug));
    expect((await pub("test-valley")).name).toBe("Test Valley");

    // edit an existing seeded destination: slug and untouched fields stay intact
    const pokhara = (await c.get("/api/admin/destinations/pokhara")).body.destination;
    const { isActive, position, usage, ...editable } = pokhara; // eslint-disable-line no-unused-vars
    const edited = await c.put("/api/admin/destinations/pokhara").send({ ...editable, slug: "hacked-slug", tagline: "Lakeside calm, edited by the test." });
    expect(edited.status).toBe(200);
    expect(edited.body.destination.slug).toBe("pokhara");
    const after = await pub("pokhara");
    expect(after.tagline).toBe("Lakeside calm, edited by the test.");
    expect(after.attractions).toEqual(JSON.parse(JSON.stringify(pokhara.attractions)));
    expect(await pub("hacked-slug")).toBeUndefined();

    // update an image and add an attraction
    const withImage = await c.put("/api/admin/destinations/pokhara").send({
      ...editable, image: "https://example.com/pokhara.jpg",
      attractions: [...editable.attractions, { id: "new-spot", name: "New spot", desc: "A newly added attraction for tests.", tags: ["nature"], cost: 1, slots: 1 }],
    });
    expect(withImage.body.destination.image).toBe("https://example.com/pokhara.jpg");
    expect((await pub("pokhara")).attractions.map((a) => a.id)).toContain("new-spot");

    // deactivate: hidden publicly but data (and reviews/bookmarks) are kept
    const u = client(app);
    await signup(u);
    await u.post("/api/destinations/test-valley/reviews").send({ rating: 5, comment: "Great" });
    expect((await c.patch("/api/admin/destinations/test-valley/active").send({ isActive: false })).body.destination.isActive).toBe(false);
    expect(await pub("test-valley")).toBeUndefined();
    expect((await u.post("/api/destinations/test-valley/reviews").send({ rating: 3 })).status).toBe(404); // no new activity
    expect((await client(app).get("/api/destinations/test-valley/reviews")).body.reviews).toHaveLength(1); // old data stays
    expect((await c.get("/api/admin/destinations")).body.destinations.find((d) => d.slug === "test-valley").usage.reviews).toBe(1);
    expect((await c.patch("/api/admin/destinations/test-valley/active").send({ isActive: true })).status).toBe(200);
    expect((await pub("test-valley")).slug).toBe("test-valley");
    expect((await c.patch("/api/admin/destinations/missing/active").send({ isActive: true })).status).toBe(404);
  });

  it("validates destination input", async () => {
    const { c } = await adminClient(app, pool);
    const bad = await c.post("/api/admin/destinations").send(newDest({ slug: "Bad Slug!", name: "x", region: "Moon", categories: [], image: "javascript:alert(1)", airport: "TOOLONG" }));
    expect(bad.status).toBe(400);
    expect(Object.keys(bad.body.error.fields).sort()).toEqual(["airport", "categories", "image", "name", "region", "slug"]);
    expect((await c.post("/api/admin/destinations").send(newDest({ attractions: [newDest().attractions[0], newDest().attractions[0]] }))).status).toBe(400); // duplicate ids
    expect((await c.get("/api/admin/destinations/nothing")).status).toBe(404);
  });

  it("will not deactivate the last active destination", async () => {
    const { c } = await adminClient(app, pool);
    const all = (await c.get("/api/admin/destinations")).body.destinations;
    for (const d of all.slice(1)) await c.patch(`/api/admin/destinations/${d.slug}/active`).send({ isActive: false });
    const last = await c.patch(`/api/admin/destinations/${all[0].slug}/active`).send({ isActive: false });
    expect(last.status).toBe(409);
  });

  it("stories can target active destinations and 'nepal' only", async () => {
    const { c } = await adminClient(app, pool);
    const u = client(app);
    await signup(u);
    expect((await u.post("/api/stories").send(validStory({ destination: "nepal" }))).status).toBe(201);
    await c.patch("/api/admin/destinations/pokhara/active").send({ isActive: false });
    expect((await u.post("/api/stories").send(validStory({ destination: "pokhara" }))).status).toBe(400);
    expect((await u.put("/api/saved/pokhara")).status).toBe(404);
  });
});

describe("review management", () => {
  it("lists, searches, filters and removes reviews; users still manage only their own", async () => {
    const { c } = await adminClient(app, pool);
    const a = client(app);
    await signup(a, { name: "Hari Thapa", email: "hari@example.com" });
    const ra = (await a.post("/api/destinations/pokhara/reviews").send({ rating: 5, comment: "Wonderful boating" })).body.review;
    const b = client(app);
    await signup(b);
    await b.post("/api/destinations/everest/reviews").send({ rating: 2, comment: "Too crowded for me" });

    expect((await c.get("/api/admin/reviews")).body.total).toBe(2);
    expect((await c.get("/api/admin/reviews?rating=2")).body.reviews).toHaveLength(1);
    expect((await c.get("/api/admin/reviews?destination=pokhara")).body.reviews[0].destinationName).toBe("Pokhara");
    expect((await c.get("/api/admin/reviews?search=boating")).body.total).toBe(1);
    expect((await c.get("/api/admin/reviews?search=hari@")).body.total).toBe(1);
    expect((await c.get("/api/admin/reviews")).body.reviews[0].author.email).toBeTruthy();

    expect((await b.delete(`/api/reviews/${ra.id}`)).status).toBe(403);
    expect((await b.delete(`/api/admin/reviews/${ra.id}`)).status).toBe(403);
    expect((await c.delete(`/api/admin/reviews/${ra.id}`)).status).toBe(200);
    expect((await c.delete(`/api/admin/reviews/${ra.id}`)).status).toBe(404);
    expect((await client(app).get("/api/destinations/pokhara/reviews")).body.reviews).toHaveLength(0);
  });
});

describe("reports", () => {
  async function setupReportable() {
    const author = client(app);
    await signup(author);
    const story = (await author.post("/api/stories").send(validStory())).body.story;
    const reviewer = client(app);
    await signup(reviewer);
    const review = (await reviewer.post("/api/destinations/pokhara/reviews").send({ rating: 1, comment: "Terrible spam link here" })).body.review;
    const reporter = client(app);
    const { user } = await signup(reporter);
    return { author, story, reviewer, review, reporter, reporterUser: user };
  }

  it("lets logged-in users report stories and reviews, blocks duplicates and self-reports", async () => {
    const { story, review, reporter, author } = await setupReportable();
    expect((await client(app).post("/api/reports").send({ contentType: "story", contentId: story.slug, reason: "spam" })).status).toBe(401);

    const ok = await reporter.post("/api/reports").send({ contentType: "story", contentId: story.slug, reason: "spam", description: "  Looks like an ad  " });
    expect(ok.status).toBe(201);
    expect(ok.body.message).toMatch(/Thank you/);
    const dup = await reporter.post("/api/reports").send({ contentType: "story", contentId: story.slug, reason: "other" });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe("ALREADY_REPORTED");
    expect((await reporter.post("/api/reports").send({ contentType: "review", contentId: review.id, reason: "harassment" })).status).toBe(201);

    expect((await author.post("/api/reports").send({ contentType: "story", contentId: story.slug, reason: "spam" })).status).toBe(403); // own content
    expect((await reporter.post("/api/reports").send({ contentType: "story", contentId: "missing", reason: "spam" })).status).toBe(404);
    expect((await reporter.post("/api/reports").send({ contentType: "review", contentId: "not-a-uuid", reason: "spam" })).status).toBe(404);
    expect((await reporter.post("/api/reports").send({ contentType: "story", contentId: story.slug, reason: "because" })).status).toBe(400);
    expect((await reporter.post("/api/reports").send({ contentType: "video", contentId: "x", reason: "spam" })).status).toBe(400);
    expect((await reporter.post("/api/reports").send({ contentType: "review", contentId: review.id, reason: "spam", description: "x".repeat(501) })).status).toBe(400);
  });

  it("cannot report unpublished (private) stories", async () => {
    const author = client(app);
    await signup(author);
    const draft = (await author.post("/api/stories").send(validStory({ status: "draft" }))).body.story;
    const other = client(app);
    await signup(other);
    expect((await other.post("/api/reports").send({ contentType: "story", contentId: draft.slug, reason: "spam" })).status).toBe(404);
  });

  it("admins review, filter, resolve, dismiss and remove reported content", async () => {
    const { c } = await adminClient(app, pool);
    const { story, review, reporter } = await setupReportable();
    const second = client(app);
    await signup(second);
    await reporter.post("/api/reports").send({ contentType: "story", contentId: story.slug, reason: "spam" });
    await second.post("/api/reports").send({ contentType: "story", contentId: story.slug, reason: "inappropriate" });
    await reporter.post("/api/reports").send({ contentType: "review", contentId: review.id, reason: "harassment" });

    const list = (await c.get("/api/admin/reports")).body;
    expect(list.total).toBe(3);
    expect(list.counts.open).toBe(3);
    const storyReport = list.reports.find((r) => r.contentType === "story");
    expect(storyReport.content.title).toBe("Three days around Phewa Lake");
    expect(storyReport.reportCount).toBe(2);
    expect(list.reports.find((r) => r.contentType === "review").content.comment).toMatch(/spam link/);
    expect((await c.get("/api/admin/reports?type=review")).body.total).toBe(1);
    expect((await c.get("/api/admin/reports?status=resolved")).body.total).toBe(0);

    // under review -> dismissed
    const reviewing = await c.patch(`/api/admin/reports/${storyReport.id}`).send({ status: "reviewing" });
    expect(reviewing.body.report.status).toBe("reviewing");
    const reviewReport = list.reports.find((r) => r.contentType === "review");
    const dismissed = await c.patch(`/api/admin/reports/${reviewReport.id}`).send({ status: "dismissed", note: "Not a violation." });
    expect(dismissed.body.report).toMatchObject({ status: "dismissed", resolutionNote: "Not a violation." });
    expect((await c.get("/api/admin/reports?status=dismissed")).body.total).toBe(1);

    // remove the story from a report: content deleted, every open report about it resolved (one transaction)
    const removed = await c.post(`/api/admin/reports/${storyReport.id}/remove-content`);
    expect(removed.status).toBe(200);
    expect((await client(app).get(`/api/stories/${story.slug}`)).status).toBe(404);
    const after = (await c.get("/api/admin/reports?type=story")).body.reports;
    expect(after.map((r) => r.status)).toEqual(["resolved", "resolved"]);
    expect(after[0].contentExists).toBe(false);
    expect(after[0].excerpt).toBe("Three days around Phewa Lake"); // report stays readable
    expect((await c.post(`/api/admin/reports/${storyReport.id}/remove-content`)).status).toBe(400); // already gone
    expect((await c.patch(`/api/admin/reports/${UUID0}`).send({ status: "resolved" })).status).toBe(404);
    expect((await c.patch(`/api/admin/reports/${storyReport.id}`).send({ status: "nonsense" })).status).toBe(400);

    // reported reviews are viewable and removable from Review Management too
    expect((await c.get("/api/admin/reviews?reported=true")).body.total).toBe(0); // that one was dismissed
    const actions = (await c.get("/api/admin/audit-log")).body.entries.map((e) => e.action);
    expect(actions).toEqual(expect.arrayContaining(["report.reviewing", "report.dismissed", "story.remove_from_report"]));
  });

  it("only admins can see reports", async () => {
    const { reporter } = await setupReportable();
    expect((await reporter.get("/api/admin/reports")).status).toBe(403);
  });
});

describe("contact messages", () => {
  const msg = (over = {}) => ({ name: "Pema Sherpa", email: "pema@example.com", subject: "Trek question", message: "How many days do I need for Gosaikunda?", ...over });

  it("accepts public submissions with validation, and shows them to admins", async () => {
    const { c } = await adminClient(app, pool);
    const ok = await client(app).post("/api/contact").send(msg());
    expect(ok.status).toBe(201);
    expect(ok.body.message).not.toMatch(/email (was )?sent/i); // no pretending an email went out
    const bad = await client(app).post("/api/contact").send({ name: "P", email: "nope", subject: "x", message: "short" });
    expect(bad.status).toBe(400);
    expect(Object.keys(bad.body.error.fields).sort()).toEqual(["email", "message", "name", "subject"]);
    expect((await request(app).post("/api/contact").set("Origin", "https://evil.example").send(msg())).status).toBe(403);

    await client(app).post("/api/contact").send(msg({ name: "Dawa Lama", email: "dawa@example.com", subject: "Hotel help", message: "Can you suggest a hotel in Bandipur?" }));
    const list = (await c.get("/api/admin/messages")).body;
    expect(list.total).toBe(2);
    expect(list.counts).toEqual({ new: 2 });
    expect((await c.get("/api/admin/messages?search=bandipur")).body.messages[0].email).toBe("dawa@example.com");
    expect((await c.get("/api/admin/messages?search=hotel&status=new")).body.total).toBe(1);

    const id = list.messages[0].id;
    expect((await c.get(`/api/admin/messages/${id}`)).body.message.message).toBeTruthy();
    expect((await c.patch(`/api/admin/messages/${id}`).send({ status: "read" })).body.message.status).toBe("read");
    expect((await c.patch(`/api/admin/messages/${id}`).send({ status: "resolved" })).body.message.status).toBe("resolved");
    expect((await c.get("/api/admin/messages?status=resolved")).body.total).toBe(1);
    expect((await c.patch(`/api/admin/messages/${id}`).send({ status: "other" })).status).toBe(400);
    expect((await c.get(`/api/admin/messages/${UUID0}`)).status).toBe(404);
  });

  it("is rate-limited per IP", async () => {
    const limited = await setup({ rateContact: 2 });
    try {
      const codes = [];
      for (let i = 0; i < 4; i++) codes.push((await client(limited.app).post("/api/contact").send(msg())).status);
      expect(codes).toEqual([201, 201, 429, 429]);
    } finally {
      await limited.pool.end();
    }
  });

  it("keeps message text inert (stored as plain text)", async () => {
    const { c } = await adminClient(app, pool);
    await client(app).post("/api/contact").send(msg({ message: "<script>alert(1)</script> hello there friend" }));
    expect((await c.get("/api/admin/messages")).body.messages[0].message).toContain("<script>");
  });
});

describe("audit log and data safety", () => {
  it("records admin actions with the acting admin", async () => {
    const { c, user } = await adminClient(app, pool);
    const u = client(app);
    const { user: target } = await signup(u);
    await c.patch(`/api/admin/users/${target.id}/status`).send({ isActive: false });
    await c.put("/api/admin/settings").send({ requireStoryApproval: false });
    const log = (await c.get("/api/admin/audit-log")).body;
    expect(log.entries.map((e) => e.action)).toEqual(["settings.update", "user.deactivate"]);
    expect(log.entries[0].adminId).toBe(user.id);
    expect(JSON.stringify(log)).not.toMatch(/password|hash/i);
  });

  it("migration is idempotent and keeps existing rows", async () => {
    const before = (await pool.query("SELECT count(*)::int AS n FROM destinations")).rows[0].n;
    const { migrate } = await import("../migrate.js");
    await migrate(pool, () => {});
    expect((await pool.query("SELECT count(*)::int AS n FROM destinations")).rows[0].n).toBe(before);
    const dest = (await pool.query("SELECT count(*)::int AS n FROM schema_migrations")).rows[0].n;
    expect(dest).toBe(3);
  });

  it("every response is JSON without stack traces even for malformed ids", async () => {
    const { c } = await adminClient(app, pool);
    for (const path of ["/api/admin/users/%27", "/api/admin/reports/zzz", "/api/admin/messages/zzz", "/api/admin/stories/%00"]) {
      const res = await c.get(path);
      expect(res.status).toBeLessThan(500);
      expect(JSON.stringify(res.body)).not.toMatch(/at .*\.js|SELECT|syntax/i);
    }
  });
});
