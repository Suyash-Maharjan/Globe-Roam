import * as stories from "../services/stories.js";
import { forbidden, notFound } from "../utils/errors.js";
import { requireDestination } from "../utils/validation.js";

export function storiesController({ pool }) {
  return {
    async list(req, res) {
      const destination = typeof req.query.destination === "string" && requireDestination(req.query.destination) ? req.query.destination : undefined;
      const limit = Number.parseInt(req.query.limit, 10) || 100;
      res.json({ stories: await stories.listPublished(pool, { destination, limit }) });
    },

    async mine(req, res) {
      res.json({ stories: await stories.listByUser(pool, req.user.id) });
    },

    // Published stories are public. Drafts/rejected ones are visible only to their author or an admin.
    async get(req, res) {
      const row = await stories.getBySlug(pool, req.params.slug);
      const canSee = row && (row.status === "published" || (req.user && (req.user.id === row.user_id || req.user.role === "admin")));
      if (!canSee) throw notFound("Story not found.");
      res.json({ story: stories.publicStory(row, { withContent: true }) });
    },

    async create(req, res) {
      res.status(201).json({ story: await stories.createStory(pool, req.user.id, req.body) });
    },

    async update(req, res) {
      const row = await stories.getBySlug(pool, req.params.slug);
      if (!row) throw notFound("Story not found.");
      if (row.user_id !== req.user.id) throw forbidden("You can only edit your own stories.");
      const story = await stories.updateStory(pool, req.params.slug, req.user.id, req.body);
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

    // Moderation (admin only).
    async setStatus(req, res) {
      const story = await stories.setStatus(pool, req.params.slug, req.body.status);
      if (!story) throw notFound("Story not found.");
      res.json({ story });
    },
  };
}
