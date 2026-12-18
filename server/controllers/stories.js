import * as stories from "../services/stories.js";
import { destinationExists } from "../services/destinations.js";
import { getSettings } from "../services/settings.js";
import { badRequest, forbidden, notFound } from "../utils/errors.js";

export function storiesController({ pool }) {
  // "nepal" is the "Across Nepal" option; anything else must be an active destination.
  async function checkDestination(slug) {
    if (slug === "nepal" || (await destinationExists(pool, slug))) return;
    throw badRequest("Please fix the highlighted fields.", { destination: "Choose a destination from the list." });
  }

  // What status a submission really gets:
  //  - "draft" stays private;
  //  - admins publish directly;
  //  - everyone else is published immediately, or sent to "pending" while approval is required.
  async function submissionStatus(user, requested) {
    if (requested === "draft") return "draft";
    if (user.role === "admin") return "published";
    return (await getSettings(pool)).require_story_approval ? "pending" : "published";
  }

  return {
    async list(req, res) {
      const destination = typeof req.query.destination === "string" ? req.query.destination : undefined;
      const limit = Number.parseInt(req.query.limit, 10) || 100;
      res.json({ stories: await stories.listPublished(pool, { destination, limit }) });
    },

    async mine(req, res) {
      res.json({ stories: await stories.listByUser(pool, req.user.id) });
    },

    // Only published stories are public. Draft, pending and rejected ones are visible only to the author or an admin.
    async get(req, res) {
      const row = await stories.getBySlug(pool, req.params.slug);
      const privileged = req.user && (req.user.id === row?.user_id || req.user.role === "admin");
      if (!row || (row.status !== "published" && !privileged)) throw notFound("Story not found.");
      res.json({ story: stories.publicStory(row, { withContent: true, withNote: !!privileged }) });
    },

    async create(req, res) {
      await checkDestination(req.body.destination);
      const status = await submissionStatus(req.user, req.body.status);
      res.status(201).json({ story: await stories.createStory(pool, req.user.id, { ...req.body, status }) });
    },

    async update(req, res) {
      const row = await stories.getBySlug(pool, req.params.slug);
      if (!row) throw notFound("Story not found.");
      if (row.user_id !== req.user.id) throw forbidden("You can only edit your own stories.");
      await checkDestination(req.body.destination);
      const status = await submissionStatus(req.user, req.body.status);
      const story = await stories.updateStory(pool, req.params.slug, req.user.id, { ...req.body, status });
      if (!story) throw notFound("Story not found.");
      res.json({ story });
    },

    async remove(req, res) {
      const row = await stories.getBySlug(pool, req.params.slug);
      if (!row) throw notFound("Story not found.");
      if (row.user_id !== req.user.id) throw forbidden("You can only delete your own stories.");
      await stories.deleteStory(pool, req.params.slug, req.user.id);
      res.json({ ok: true });
    },
  };
}
