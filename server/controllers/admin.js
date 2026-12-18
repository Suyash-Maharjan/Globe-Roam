import * as admin from "../services/admin.js";
import * as stories from "../services/stories.js";
import * as dests from "../services/destinations.js";
import * as reports from "../services/reports.js";
import * as contact from "../services/contact.js";
import { audit, listAudit } from "../services/audit.js";
import { getSettings, setSetting } from "../services/settings.js";
import { notFound } from "../utils/errors.js";
import { pageParams } from "../utils/pagination.js";

const oneOf = (value, allowed) => (allowed.includes(value) ? value : undefined);
const str = (v) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

export function adminController({ pool }) {
  const wrap = (rows, p, total, key) => ({ [key]: rows, page: p.page, pageSize: p.pageSize, total });

  return {
    async overview(_req, res) {
      res.json(await admin.overview(pool));
    },

    // Users
    async users(req, res) {
      const p = pageParams(req.query);
      const out = await admin.listUsers(pool, {
        search: str(req.query.search),
        role: oneOf(req.query.role, ["user", "admin"]),
        status: oneOf(req.query.status, ["active", "inactive"]),
        limit: p.pageSize,
        offset: p.offset,
      });
      res.json(wrap(out.users, p, out.total, "users"));
    },
    async user(req, res) {
      res.json({ user: await admin.getUser(pool, req.params.id) });
    },
    async setUserStatus(req, res) {
      res.json({ user: await admin.setUserActive(pool, req.user, req.params.id, req.body.isActive) });
    },

    // Stories
    async stories(req, res) {
      const p = pageParams(req.query);
      const out = await stories.adminList(pool, {
        search: str(req.query.search),
        destination: str(req.query.destination),
        status: oneOf(req.query.status, ["draft", "pending", "published", "rejected"]),
        limit: p.pageSize,
        offset: p.offset,
      });
      res.json({ ...wrap(out.stories, p, out.total, "stories"), counts: out.counts });
    },
    async story(req, res) {
      const story = await stories.adminGet(pool, req.params.slug);
      if (!story) throw notFound("Story not found.");
      res.json({ story });
    },
    async setStoryStatus(req, res) {
      const story = await stories.setStatus(pool, req.user, req.params.slug, req.body.status, req.body.note);
      if (!story) throw notFound("Story not found.");
      res.json({ story });
    },
    async removeStory(req, res) {
      if (!(await stories.adminRemove(pool, req.user, req.params.slug))) throw notFound("Story not found.");
      res.json({ ok: true });
    },

    // Destinations
    async destinations(_req, res) {
      const [list, usage] = await Promise.all([dests.listDestinations(pool, { includeInactive: true }), dests.destinationUsage(pool)]);
      res.json({ destinations: list.map((d) => ({ ...d, usage: usage[d.slug] })) });
    },
    async destination(req, res) {
      const d = await dests.getDestinationRow(pool, req.params.slug);
      if (!d) throw notFound("Destination not found.");
      res.json({ destination: d });
    },
    async createDestination(req, res) {
      const d = await dests.createDestination(pool, req.body, req.user.id);
      await audit(pool, req.user, "destination.create", "destination", d.slug, { name: d.name });
      res.status(201).json({ destination: d });
    },
    async updateDestination(req, res) {
      // The URL decides which destination changes; a different slug in the body is ignored.
      const d = await dests.updateDestination(pool, req.params.slug, { ...req.body, slug: req.params.slug }, req.user.id);
      await audit(pool, req.user, "destination.update", "destination", d.slug, { name: d.name });
      res.json({ destination: d });
    },
    async setDestinationActive(req, res) {
      const d = await dests.setDestinationActive(pool, req.params.slug, req.body.isActive, req.user.id);
      await audit(pool, req.user, d.isActive ? "destination.activate" : "destination.deactivate", "destination", d.slug);
      res.json({ destination: d });
    },

    // Reviews
    async reviews(req, res) {
      const p = pageParams(req.query);
      const rating = Number.parseInt(req.query.rating, 10);
      const out = await admin.listReviews(pool, {
        search: str(req.query.search),
        rating: rating >= 1 && rating <= 5 ? rating : undefined,
        destination: str(req.query.destination),
        reported: req.query.reported === "true",
        limit: p.pageSize,
        offset: p.offset,
      });
      res.json(wrap(out.reviews, p, out.total, "reviews"));
    },
    async removeReview(req, res) {
      res.json(await admin.removeReview(pool, req.user, req.params.id));
    },

    // Reports
    async reports(req, res) {
      const p = pageParams(req.query);
      const out = await reports.listReports(pool, {
        status: oneOf(req.query.status, ["open", "reviewing", "resolved", "dismissed"]),
        type: oneOf(req.query.type, ["story", "review"]),
        search: str(req.query.search),
        limit: p.pageSize,
        offset: p.offset,
      });
      res.json({ ...wrap(out.reports, p, out.total, "reports"), counts: out.counts });
    },
    async setReportStatus(req, res) {
      res.json({ report: await reports.updateReportStatus(pool, req.user, req.params.id, req.body) });
    },
    async removeReported(req, res) {
      res.json(await reports.removeReportedContent(pool, req.user, req.params.id));
    },

    // Contact messages
    async messages(req, res) {
      const p = pageParams(req.query);
      const out = await contact.listMessages(pool, {
        status: oneOf(req.query.status, ["new", "read", "resolved"]),
        search: str(req.query.search),
        limit: p.pageSize,
        offset: p.offset,
      });
      res.json({ ...wrap(out.messages, p, out.total, "messages"), counts: out.counts });
    },
    async message(req, res) {
      res.json({ message: await contact.getMessage(pool, req.params.id) });
    },
    async setMessageStatus(req, res) {
      res.json({ message: await contact.setMessageStatus(pool, req.user, req.params.id, req.body.status) });
    },

    // Settings and audit log
    async settings(_req, res) {
      const s = await getSettings(pool);
      res.json({ settings: { requireStoryApproval: s.require_story_approval } });
    },
    async updateSettings(req, res) {
      await setSetting(pool, "require_story_approval", req.body.requireStoryApproval, req.user.id);
      await audit(pool, req.user, "settings.update", "settings", "require_story_approval", { value: req.body.requireStoryApproval });
      res.json({ settings: { requireStoryApproval: req.body.requireStoryApproval } });
    },
    async auditLog(req, res) {
      const p = pageParams(req.query, { defaultSize: 25, maxSize: 100 });
      const out = await listAudit(pool, { limit: p.pageSize, offset: p.offset });
      res.json(wrap(out.entries, p, out.total, "entries"));
    },
  };
}
