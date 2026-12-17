import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { attachUser } from "./middleware/auth.js";
import { originCheck } from "./middleware/security.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { buildRoutes } from "./routes/index.js";

const PgStore = connectPgSimple(session);

// Builds the Express app. `pool` and `config` are injected so tests can use a separate database.
export function createApp({ pool, config }) {
  const app = express();
  app.disable("x-powered-by");
  if (config.trustProxy) app.set("trust proxy", config.trustProxy);

  app.use(
    helmet(
      config.serveStatic
        ? {
            contentSecurityPolicy: {
              directives: {
                defaultSrc: ["'self'"],
                imgSrc: ["'self'", "data:", "https:"],
                styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
                fontSrc: ["'self'", "https://fonts.gstatic.com"],
                connectSrc: ["'self'", "https://en.wikipedia.org"],
              },
            },
          }
        : {}
    )
  );

  // CORS: only the configured frontend origins may call the API with cookies.
  app.use(cors({ origin: config.clientOrigins, credentials: true }));
  app.use(express.json({ limit: "100kb" }));

  app.use(
    session({
      name: "globeroam.sid",
      secret: config.sessionSecret,
      resave: false,
      saveUninitialized: false,
      rolling: true,
      store: new PgStore({ pool, tableName: "session", createTableIfMissing: false, errorLog: () => {} }),
      cookie: {
        httpOnly: true, // not readable by JavaScript
        secure: config.cookieSecure, // HTTPS only in production
        sameSite: config.cookieSameSite,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      },
    })
  );

  app.use("/api", originCheck(config.clientOrigins), attachUser(pool), buildRoutes({ pool, config }));
  app.use("/api", notFoundHandler);

  if (config.serveStatic) {
    const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist");
    app.use(express.static(dist));
    app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(dist, "index.html")));
  }

  app.use(errorHandler());
  return app;
}
