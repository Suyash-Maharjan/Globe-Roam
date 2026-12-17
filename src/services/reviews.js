import { api } from "./api";

export const COMMENT_MAX = 1500;

export async function listReviews(destinationId) {
  return api.get(`/destinations/${encodeURIComponent(destinationId)}/reviews`);
}
export async function createReview(destinationId, { rating, comment }) {
  return (await api.post(`/destinations/${encodeURIComponent(destinationId)}/reviews`, { rating, comment })).review;
}
export async function updateReview(id, { rating, comment }) {
  return (await api.put(`/reviews/${encodeURIComponent(id)}`, { rating, comment })).review;
}
export async function deleteReview(id) {
  await api.del(`/reviews/${encodeURIComponent(id)}`);
}
