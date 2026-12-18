import { HttpError, notFound } from "../utils/errors.js";
import { likePattern, where } from "../utils/pagination.js";
import { audit, transaction } from "./audit.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ---- Dashboard overview: every number is a live SQL query --------------------------------
export async function overview(pool) {
  const q = (sql, params) => pool.query(sql, params);
  const [users, stories, dests, reviews, reports, contact, recentUsers, recentStories, pendingStories, signups, ratings] = await Promise.all([
    q("SELECT count(*)::int AS total, count(*) FILTER (WHERE is_active)::int AS active, count(*) FILTER (WHERE role = 'admin')::int AS admins FROM users"),
    q("SELECT status, count(*)::int AS n FROM stories GROUP BY status"),
    q("SELECT count(*)::int AS total, count(*) FILTER (WHERE is_active)::int AS active FROM destinations"),
    q("SELECT count(*)::int AS total, round(avg(rating)::numeric, 1)::float AS average FROM reviews"),
    q(`SELECT count(*)::int AS total,
              count(*) FILTER (WHERE status IN ('open','reviewing'))::int AS open,
              (SELECT count(*)::int FROM (SELECT DISTINCT content_type, content_id FROM reports) x) AS distinct_content
       FROM reports`),
    q("SELECT count(*) FILTER (WHERE status = 'new')::int AS new, count(*)::int AS total FROM contact_messages"),
    q("SELECT id, name, email, role, is_active, created_at FROM users ORDER BY created_at DESC LIMIT 6"),
    q(`SELECT s.slug, s.title, s.destination, s.created_at, u.name AS author_name
       FROM stories s JOIN users u ON u.id = s.user_id WHERE s.status = 'published' ORDER BY s.updated_at DESC LIMIT 6`),
    q(`SELECT s.slug, s.title, s.destination, s.created_at, u.name AS author_name
       FROM stories s JOIN users u ON u.id = s.user_id WHERE s.status = 'pending' ORDER BY s.created_at ASC LIMIT 6`),
    q(`SELECT d::date::text AS day, count(u.id)::int AS n
       FROM generate_series(current_date - 13, current_date, interval '1 day') d
       LEFT JOIN users u ON u.created_at::date = d::date GROUP BY d ORDER BY d`),
    q("SELECT rating, count(*)::int AS n FROM reviews GROUP BY rating ORDER BY rating"),
  ]);
  const byStatus = Object.fromEntries(stories.rows.map((r) => [r.status, r.n]));
  const status = { draft: 0, pending: 0, published: 0, rejected: 0, ...byStatus };
  return {
    totals: {
      users: users.rows[0].total,
      activeUsers: users.rows[0].active,
      admins: users.rows[0].admins,
      publishedStories: status.published,
      pendingStories: status.pending,
      destinations: dests.rows[0].total,
      activeDestinations: dests.rows[0].active,
      reviews: reviews.rows[0].total,
      averageRating: reviews.rows[0].average,
      reports: reports.rows[0].total,
      openReports: reports.rows[0].open,
      reportedContent: reports.rows[0].distinct_content,
      newMessages: contact.rows[0].new,
      messages: contact.rows[0].total,
    },
    storiesByStatus: status,
    ratingDistribution: [1, 2, 3, 4, 5].map((r) => ({ rating: r, count: ratings.rows.find((x) => x.rating === r)?.n || 0 })),
    signupsByDay: signups.rows,
    recentUsers: recentUsers.rows.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, isActive: u.is_active, createdAt: u.created_at })),
    recentStories: recentStories.rows.map((s) => ({ slug: s.slug, title: s.title, destination: s.destination, createdAt: s.created_at, authorName: s.author_name })),
    pendingStories: pendingStories.rows.map((s) => ({ slug: s.slug, title: s.title, destination: s.destination, createdAt: s.created_at, authorName: s.author_name })),
  };
}

// ---- Users -------------------------------------------------------------------------------
// Never selects password_hash.
const userRow = (r) => ({
  id: r.id, name: r.name, email: r.email, role: r.role, isActive: r.is_active, profilePicture: r.profile_picture,
  createdAt: r.created_at, deactivatedAt: r.deactivated_at, publishedStories: r.published_stories, totalStories: r.total_stories,
});

export async function listUsers(pool, { search, role, status, limit, offset }) {
  const w = where();
  if (search) w.add("(u.name ILIKE ? OR u.email ILIKE ?)", likePattern(search), likePattern(search));
  if (role) w.add("u.role = ?", role);
  if (status) w.add("u.is_active = ?", status === "active");
  const n = w.params.length;
  const [rows, count] = await Promise.all([
    pool.query(
      `SELECT u.id, u.name, u.email, u.role, u.is_active, u.profile_picture, u.created_at, u.deactivated_at,
              (SELECT count(*)::int FROM stories s WHERE s.user_id = u.id AND s.status = 'published') AS published_stories,
              (SELECT count(*)::int FROM stories s WHERE s.user_id = u.id) AS total_stories
       FROM users u ${w.sql()} ORDER BY u.created_at DESC LIMIT $${n + 1} OFFSET $${n + 2}`,
      [...w.params, limit, offset]
    ),
    pool.query(`SELECT count(*)::int AS n FROM users u ${w.sql()}`, w.params),
  ]);
  return { users: rows.rows.map(userRow), total: count.rows[0].n };
}

export async function getUser(pool, id) {
  if (!UUID.test(id)) throw notFound("User not found.");
  const { rows } = await pool.query(
    `SELECT u.id, u.name, u.email, u.role, u.is_active, u.profile_picture, u.created_at, u.deactivated_at,
            (SELECT count(*)::int FROM stories s WHERE s.user_id = u.id AND s.status = 'published') AS published_stories,
            (SELECT count(*)::int FROM stories s WHERE s.user_id = u.id) AS total_stories
     FROM users u WHERE u.id = $1`,
    [id]
  );
  if (!rows[0]) throw notFound("User not found.");
  const [byStatus, extra, recent] = await Promise.all([
    pool.query("SELECT status, count(*)::int AS n FROM stories WHERE user_id = $1 GROUP BY status", [id]),
    pool.query(
      `SELECT (SELECT count(*)::int FROM reviews WHERE user_id = $1) AS reviews,
              (SELECT count(*)::int FROM saved_destinations WHERE user_id = $1) AS saved,
              (SELECT count(*)::int FROM reports WHERE reporter_id = $1) AS reports_made`,
      [id]
    ),
    pool.query("SELECT slug, title, status, created_at FROM stories WHERE user_id = $1 ORDER BY created_at DESC LIMIT 8", [id]),
  ]);
  return {
    ...userRow(rows[0]),
    storiesByStatus: Object.fromEntries(byStatus.rows.map((r) => [r.status, r.n])),
    reviews: extra.rows[0].reviews,
    saved: extra.rows[0].saved,
    reportsMade: extra.rows[0].reports_made,
    recentStories: recent.rows.map((s) => ({ slug: s.slug, title: s.title, status: s.status, createdAt: s.created_at })),
  };
}

// Activate or deactivate (never delete). Guards: not yourself, never the last active admin.
export async function setUserActive(pool, admin, id, isActive) {
  if (!UUID.test(id)) throw notFound("User not found.");
  await transaction(pool, async (db) => {
    const target = (await db.query("SELECT id, role, is_active FROM users WHERE id = $1 FOR UPDATE", [id])).rows[0];
    if (!target) throw notFound("User not found.");
    if (!isActive) {
      // Lock all active admins so two simultaneous requests cannot both pass the check.
      const admins = (await db.query("SELECT id FROM users WHERE role = 'admin' AND is_active FOR UPDATE")).rows;
      const othersLeft = admins.filter((a) => a.id !== id).length;
      if (target.role === "admin" && target.is_active && othersLeft === 0) {
        throw new HttpError(409, "LAST_ADMIN", "This is the last active administrator account. It cannot be deactivated.");
      }
      if (id === admin.id) throw new HttpError(409, "SELF_DEACTIVATE", "You cannot deactivate your own account.");
    }
    await db.query(
      "UPDATE users SET is_active = $2, deactivated_at = CASE WHEN $2 THEN NULL ELSE now() END, updated_at = now() WHERE id = $1",
      [id, isActive]
    );
    // Deactivation ends every session of that user straight away.
    if (!isActive) await db.query(`DELETE FROM "session" WHERE sess ->> 'userId' = $1`, [id]);
    await audit(db, admin, isActive ? "user.activate" : "user.deactivate", "user", id);
  });
  return getUser(pool, id);
}

// ---- Reviews -----------------------------------------------------------------------------
export async function listReviews(pool, { search, rating, destination, reported, limit, offset }) {
  const w = where();
  if (search) w.add("(r.comment ILIKE ? OR u.name ILIKE ? OR u.email ILIKE ?)", likePattern(search), likePattern(search), likePattern(search));
  if (rating) w.add("r.rating = ?", rating);
  if (destination) w.add("r.destination_id = ?", destination);
  if (reported) w.add("EXISTS (SELECT 1 FROM reports x WHERE x.content_type = 'review' AND x.content_id = r.id AND x.status IN ('open','reviewing'))");
  const n = w.params.length;
  const [rows, count] = await Promise.all([
    pool.query(
      `SELECT r.id, r.rating, r.comment, r.destination_id, r.created_at, r.updated_at,
              u.id AS user_id, u.name AS author_name, u.email AS author_email, d.name AS destination_name,
              (SELECT count(*)::int FROM reports x WHERE x.content_type = 'review' AND x.content_id = r.id AND x.status IN ('open','reviewing')) AS open_reports
       FROM reviews r JOIN users u ON u.id = r.user_id LEFT JOIN destinations d ON d.slug = r.destination_id ${w.sql()}
       ORDER BY r.created_at DESC LIMIT $${n + 1} OFFSET $${n + 2}`,
      [...w.params, limit, offset]
    ),
    pool.query(`SELECT count(*)::int AS n FROM reviews r JOIN users u ON u.id = r.user_id ${w.sql()}`, w.params),
  ]);
  return {
    total: count.rows[0].n,
    reviews: rows.rows.map((r) => ({
      id: r.id, rating: r.rating, comment: r.comment, destinationId: r.destination_id, destinationName: r.destination_name || r.destination_id,
      createdAt: r.created_at, updatedAt: r.updated_at, openReports: r.open_reports,
      author: { id: r.user_id, name: r.author_name, email: r.author_email },
    })),
  };
}

export async function removeReview(pool, admin, id) {
  if (!UUID.test(id)) throw notFound("Review not found.");
  return transaction(pool, async (db) => {
    const { rows } = await db.query("DELETE FROM reviews WHERE id = $1 RETURNING destination_id, rating", [id]);
    if (!rows[0]) throw notFound("Review not found.");
    await db.query(
      `UPDATE reports SET status = 'resolved', resolution_note = 'Content removed by a moderator.', handled_by = $2, handled_at = now()
       WHERE content_type = 'review' AND content_id = $1 AND status IN ('open','reviewing')`,
      [id, admin.id]
    );
    await audit(db, admin, "review.remove", "review", id, { destination: rows[0].destination_id, rating: rows[0].rating });
    return { ok: true };
  });
}
