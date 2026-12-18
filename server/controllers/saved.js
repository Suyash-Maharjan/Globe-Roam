import * as saved from "../services/saved.js";
import { notFound } from "../utils/errors.js";
import { destinationExists } from "../services/destinations.js";

export function savedController({ pool }) {
  const check = async (id) => {
    if (!(await destinationExists(pool, id))) throw notFound("Destination not found.");
  };
  return {
    async list(req, res) {
      res.json({ saved: await saved.listSaved(pool, req.user.id) });
    },
    async add(req, res) {
      await check(req.params.destinationId);
      await saved.addSaved(pool, req.user.id, req.params.destinationId);
      res.json({ saved: true, destinationId: req.params.destinationId });
    },
    async remove(req, res) {
      await check(req.params.destinationId);
      await saved.removeSaved(pool, req.user.id, req.params.destinationId);
      res.json({ saved: false, destinationId: req.params.destinationId });
    },
  };
}
