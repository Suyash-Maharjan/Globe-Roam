import "dotenv/config";

const isProd = process.env.NODE_ENV === "production";
const isTest = process.env.NODE_ENV === "test";

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}. Copy .env.example to .env and fill it in.`);
  return value;
}

export function loadConfig(overrides = {}) {
  const onVercel = Boolean(process.env.VERCEL); // Vercel always serves over HTTPS behind its own proxy
  const sessionSecret = overrides.sessionSecret ?? process.env.SESSION_SECRET ?? (isTest ? "test-secret-test-secret-test-secret-123" : required("SESSION_SECRET"));
  if (!isTest && (sessionSecret.length < 32 || /change[-_ ]?me/i.test(sessionSecret))) {
    throw new Error("SESSION_SECRET must be a random string of at least 32 characters (see .env.example).");
  }
  const clientOrigins = (overrides.clientOrigins ?? process.env.CLIENT_ORIGIN ?? "http://localhost:5173")
    .toString()
    .split(",")
    .map((s) => s.trim().replace(/\/$/, ""))
    .filter(Boolean);

  // On Vercel, each preview deployment has its own address. Vercel provides these as system environment
  // variables, so the site's own deployment addresses are trusted automatically (no wildcard, nothing else).
  for (const host of [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]) {
    if (process.env.VERCEL && host) {
      const origin = `https://${host}`;
      if (!clientOrigins.includes(origin)) clientOrigins.push(origin);
    }
  }

  return {
    isProd,
    isTest,
    port: Number(process.env.PORT || 4000),
    databaseUrl: overrides.databaseUrl ?? (isTest ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL) ?? required("DATABASE_URL"),
    sessionSecret,
    clientOrigins,
    // Cookie is Secure in production (needs HTTPS). SameSite=Lax blocks cross-site POSTs.
    cookieSameSite: process.env.COOKIE_SAMESITE || "lax",
    cookieSecure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === "true" : isProd || onVercel,
    trustProxy: process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) : isProd || onVercel ? 1 : 0,
    bcryptRounds: isTest ? 4 : Number(process.env.BCRYPT_ROUNDS || 12),
    rateLimit: {
      windowMs: 15 * 60 * 1000,
      general: Number(overrides.rateGeneral ?? process.env.RATE_LIMIT_GENERAL ?? (isTest ? 10000 : 300)),
      contact: Number(overrides.rateContact ?? process.env.RATE_LIMIT_CONTACT ?? (isTest ? 10000 : 5)),
      auth: Number(overrides.rateAuth ?? process.env.RATE_LIMIT_AUTH ?? (isTest ? 10000 : 20)),
    },
    serveStatic: process.env.SERVE_STATIC === "true",
  };
}
