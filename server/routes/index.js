import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { authController } from "../controllers/auth.js";
import { storiesController } from "../controllers/stories.js";
import { savedController } from "../controllers/saved.js";
import { reviewsController } from "../controllers/reviews.js";
import { publicController } from "../controllers/public.js";
import { buildAdminRoutes } from "./admin.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import {
  loginSchema, passwordChangeSchema, profileSchema, registerSchema,
  contactSchema, reportSchema, reviewSchema, storySchema, validate,
} from "../utils/validation.js";

const limiter = (max, windowMs, message) =>
  rateLimit({
    windowMs,
    limit: max,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, res) => res.status(429).json({ error: { code: "RATE_LIMITED", message } }),
  });

export function buildRoutes(deps) {
  const { pool, config } = deps;
  const router = Router();
  const auth = authController(deps);
  const stories = storiesController(deps);
  const saved = savedController(deps);
  const reviews = reviewsController(deps);
  const pub = publicController(deps);

  const { windowMs } = config.rateLimit;
  router.use(limiter(config.rateLimit.general, windowMs, "Too many requests. Please slow down."));
  const authLimit = limiter(config.rateLimit.auth, windowMs, "Too many attempts. Please wait a few minutes and try again.");

  const reportLimit = limiter(20, windowMs, "You are sending too many reports. Please try again later.");
  const contactLimit = limiter(config.rateLimit.contact, 60 * 60 * 1000, "Too many messages from your network. Please try again in an hour.");

  router.get("/health", async (_req, res) => {
    await pool.query("SELECT 1");
    res.json({ ok: true, database: "up" });
  });

  // Auth
  router.post("/auth/register", authLimit, validate(registerSchema), auth.register);
  router.post("/auth/login", authLimit, validate(loginSchema), auth.login);
  router.post("/auth/logout", auth.logout);
  router.get("/auth/me", auth.me);

  // Profile (own account only: every query is keyed by req.user.id, never by a client-sent id)
  router.get("/profile", requireAuth, auth.getProfile);
  router.patch("/profile", requireAuth, validate(profileSchema), auth.updateProfile);
  router.post("/profile/password", authLimit, requireAuth, validate(passwordChangeSchema), auth.changePassword);

  // Stories
  router.get("/stories", stories.list);
  router.get("/stories/mine", requireAuth, stories.mine);
  router.get("/stories/:slug", stories.get);
  router.post("/stories", requireAuth, validate(storySchema), stories.create);
  router.put("/stories/:slug", requireAuth, validate(storySchema), stories.update);
  router.delete("/stories/:slug", requireAuth, stories.remove);

  // Destinations (public list of active ones, managed from the admin dashboard)
  router.get("/destinations", pub.destinations);

  // Reports and contact
  router.post("/reports", reportLimit, requireAuth, validate(reportSchema), pub.report);
  router.post("/contact", contactLimit, validate(contactSchema), pub.contact);

  // Admin: ONE guard for the whole subtree, so no admin route can be added without it.
  router.use("/admin", requireAdmin, buildAdminRoutes(deps));

  // Saved destinations
  router.get("/saved", requireAuth, saved.list);
  router.put("/saved/:destinationId", requireAuth, saved.add);
  router.delete("/saved/:destinationId", requireAuth, saved.remove);

  // Reviews
  router.get("/destinations/:destinationId/reviews", reviews.list);
  router.post("/destinations/:destinationId/reviews", requireAuth, validate(reviewSchema), reviews.create);
  router.put("/reviews/:id", requireAuth, validate(reviewSchema), reviews.update);
  router.delete("/reviews/:id", requireAuth, reviews.remove);

  return router;
}
