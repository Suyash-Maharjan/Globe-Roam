import * as reviews from "../services/reviews.js";
import { forbidden, notFound } from "../utils/errors.js";
import { requireDestination } from "../utils/validation.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function reviewsController({ pool }) {
  const dest = (id) => {
    if (!requireDestination(id)) throw notFound("Destination not found.");
  };
  async function owned(req) {
    if (!UUID.test(req.params.id)) throw notFound("Review not found.");
    const review = await reviews.getReview(pool, req.params.id);
    if (!review) throw notFound("Review not found.");
    if (review.authorId !== req.user.id) throw forbidden("You can only change your own reviews.");
  }
  return {
    async list(req, res) {
      dest(req.params.destinationId);
      res.json(await reviews.listForDestination(pool, req.params.destinationId));
    },
    async create(req, res) {
      dest(req.params.destinationId);
      res.status(201).json({ review: await reviews.createReview(pool, req.user.id, req.params.destinationId, req.body) });
    },
    async update(req, res) {
      await owned(req);
      res.json({ review: await reviews.updateReview(pool, req.params.id, req.user.id, req.body) });
    },
    async remove(req, res) {
      await owned(req);
      await reviews.deleteReview(pool, req.params.id, req.user.id);
      res.json({ ok: true });
    },
  };
}
