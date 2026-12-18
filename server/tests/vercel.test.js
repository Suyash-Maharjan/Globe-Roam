import fs from "node:fs";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadConfig } from "../config/env.js";

const vercelJson = JSON.parse(fs.readFileSync(new URL("../../vercel.json", import.meta.url), "utf8"));
const rule = (src) => new RegExp("^" + src + "$");

describe("vercel.json routing", () => {
  const [apiRootRule, apiRule, spaRule] = vercelJson.rewrites;

  it("sends /api and /api/* to the function and never to index.html", () => {
    expect(apiRootRule.destination).toBe("/api");
    expect(rule(apiRootRule.source).test("/api")).toBe(true);
    expect(rule(spaRule.source).test("/api")).toBe(false);
    expect(apiRule.destination).toBe("/api");
    for (const p of ["/api/health", "/api/auth/login", "/api/admin/users", "/api/stories/some-slug"]) {
      expect(rule(apiRule.source).test(p)).toBe(true);
      expect(rule(spaRule.source).test(p)).toBe(false);
    }
  });

  it("sends React routes to the single-page app", () => {
    expect(spaRule.destination).toBe("/index.html");
    for (const p of ["/", "/admin", "/admin/users", "/blog", "/blog/a-story", "/destinations/pokhara", "/profile"]) {
      expect(rule(spaRule.source).test(p.slice(1) ? p : "/")).toBe(true);
    }
  });

  it("lists both API rules before the SPA rule and builds the Vite output", () => {
    expect(vercelJson.rewrites.indexOf(apiRootRule)).toBeLessThan(vercelJson.rewrites.indexOf(spaRule));
    expect(vercelJson.rewrites.indexOf(apiRule)).toBeLessThan(vercelJson.rewrites.indexOf(spaRule));
    expect(vercelJson.outputDirectory).toBe("dist");
    expect(vercelJson.framework).toBe("vite");
  });

  it("contains no secrets", () => {
    expect(JSON.stringify(vercelJson)).not.toMatch(/postgres(ql)?:\/\/|SESSION_SECRET|password/i);
  });
});

describe("Vercel environment handling", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("trusts only this deployment's own Vercel addresses, and only on Vercel", () => {
    vi.stubEnv("CLIENT_ORIGIN", "https://globe-roam.example.com");
    vi.stubEnv("VERCEL_URL", "globe-roam-abc123.vercel.app");
    expect(loadConfig().clientOrigins).toEqual(["https://globe-roam.example.com"]);
    vi.stubEnv("VERCEL", "1");
    expect(loadConfig().clientOrigins).toEqual(["https://globe-roam.example.com", "https://globe-roam-abc123.vercel.app"]);
  });
});

describe("api/index.js (Vercel entry)", () => {
  it("exports a working Express app that serves /api and keeps JSON for unknown routes", async () => {
    const { default: app } = await import("../../api/index.js");
    expect(typeof app).toBe("function");
    const health = await request(app).get("/api/health");
    expect(health.status).toBe(200);
    expect(health.body.database).toBe("up");
    const unknown = await request(app).get("/api/does-not-exist");
    expect(unknown.status).toBe(404);
    expect(unknown.headers["content-type"]).toMatch(/json/);
  });
});

describe("secure defaults on Vercel", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("uses Secure cookies and one trusted proxy even if NODE_ENV was not set to production", () => {
    vi.stubEnv("VERCEL", "1");
    const c = loadConfig();
    expect(c.cookieSecure).toBe(true);
    expect(c.trustProxy).toBe(1);
  });
});
