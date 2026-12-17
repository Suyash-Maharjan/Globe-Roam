import { conflict } from "../utils/errors.js";

function publicReview(r) {
  return {
    id: r.id,
    destinationId: r.destination_id,
    rating: r.rating,
    comment: r.comment,
    authorId: r.user_id,
    authorName: r.author_name,
    authorAvatar: r.author_avatar,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

const SELECT = `
  SELECT r.id, r.user_id, r.destination_id, r.rating, r.comment, r.created_at, r.updated_at,
         u.name AS author_name, u.profile_picture AS author_avatar
  FROM reviews r JOIN users u ON u.id = r.user_id`;

export async function listForDestination(pool, destinationId) {
  const [list, agg] = await Promise.all([
    pool.query(`${SELECT} WHERE r.destination_id = $1 ORDER BY r.created_at DESC LIMIT 200`, [destinationId]),
    pool.query("SELECT count(*)::int AS count, round(avg(rating)::numeric, 1)::float AS average FROM reviews WHERE destination_id = $1", [destinationId]),
  ]);
  return { reviews: list.rows.map(publicReview), summary: { count: agg.rows[0].count, average: agg.rows[0].average } };
}

export async function getReview(pool, id) {
  const { rows } = await pool.query(`${SELECT} WHERE r.id = $1`, [id]);
  return rows[0] ? publicReview(rows[0]) : null;
}

export async function createReview(pool, userId, destinationId, { rating, comment }) {
  try {
    const { rows } = await pool.query(
      "INSERT INTO reviews (user_id, destination_id, rating, comment) VALUES ($1,$2,$3,$4) RETURNING id",
      [userId, destinationId, rating, comment]
    );
    return getReview(pool, rows[0].id);
  } catch (err) {
    if (err.code === "23505") throw conflict("REVIEW_EXISTS", "You have already reviewed this destination. Edit your review instead.");
    throw err;
  }
}

export async function updateReview(pool, id, userId, { rating, comment }) {
  const { rows } = await pool.query(
    "UPDATE reviews SET rating=$3, comment=$4, updated_at=now() WHERE id=$1 AND user_id=$2 RETURNING id",
    [id, userId, rating, comment]
  );
  return rows[0] ? getReview(pool, rows[0].id) : null;
}

export async function deleteReview(pool, id, userId) {
  const { rowCount } = await pool.query("DELETE FROM reviews WHERE id=$1 AND user_id=$2", [id, userId]);
  return rowCount > 0;
}
