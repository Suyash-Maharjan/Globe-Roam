import { Router } from "express";
import { adminController } from "../controllers/admin.js";
import {
  activeSchema, destinationSchema, messageStatusSchema, reportStatusSchema,
  settingsSchema, statusSchema, userStatusSchema, validate,
} from "../utils/validation.js";

// Mounted at /api/admin behind requireAdmin (session + admin role), see routes/index.js.
export function buildAdminRoutes(deps) {
  const r = Router();
  const c = adminController(deps);

  r.get("/overview", c.overview);

  r.get("/users", c.users);
  r.get("/users/:id", c.user);
  r.patch("/users/:id/status", validate(userStatusSchema), c.setUserStatus);

  r.get("/stories", c.stories);
  r.get("/stories/:slug", c.story);
  r.patch("/stories/:slug/status", validate(statusSchema), c.setStoryStatus);
  r.delete("/stories/:slug", c.removeStory);

  r.get("/destinations", c.destinations);
  r.post("/destinations", validate(destinationSchema), c.createDestination);
  r.get("/destinations/:slug", c.destination);
  r.put("/destinations/:slug", validate(destinationSchema), c.updateDestination);
  r.patch("/destinations/:slug/active", validate(activeSchema), c.setDestinationActive);

  r.get("/reviews", c.reviews);
  r.delete("/reviews/:id", c.removeReview);

  r.get("/reports", c.reports);
  r.patch("/reports/:id", validate(reportStatusSchema), c.setReportStatus);
  r.post("/reports/:id/remove-content", c.removeReported);

  r.get("/messages", c.messages);
  r.get("/messages/:id", c.message);
  r.patch("/messages/:id", validate(messageStatusSchema), c.setMessageStatus);

  r.get("/settings", c.settings);
  r.put("/settings", validate(settingsSchema), c.updateSettings);
  r.get("/audit-log", c.auditLog);

  return r;
}
