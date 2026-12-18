import * as dests from "../services/destinations.js";
import * as reports from "../services/reports.js";
import * as contact from "../services/contact.js";

export function publicController({ pool }) {
  return {
    async destinations(_req, res) {
      const list = await dests.listDestinations(pool);
      // Strip admin-only bookkeeping from the public payload.
      res.json({ destinations: list.map(({ isActive, position, ...d }) => d) }); // eslint-disable-line no-unused-vars
    },
    async report(req, res) {
      const report = await reports.createReport(pool, req.user, req.body);
      res.status(201).json({ ok: true, report, message: "Thank you. Our moderators will review this report." });
    },
    // Stored for the admin team. No email is sent.
    async contact(req, res) {
      await contact.createMessage(pool, req.body);
      res.status(201).json({ ok: true, message: "Your message has been received. We will get back to you soon." });
    },
  };
}
