import { conflict, notFound, forbidden, badRequest } from "../utils/errors.js";
import { likePattern, where } from "../utils/pagination.js";
import { audit, transaction } from "./audit.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const excerpt = (s, n = 200) => String(s).replace(/\s+/g, " ").trim().slice(0, n);

// A user reports a story (by slug) or a review (by id).
export async function createReport(pool, user, { contentType, contentId, reason, description }) {
  let target;
  if (contentType === "story") {
    const { rows } = await pool.query("SELECT id, user_id, title, status FROM stories WHERE slug = $1", [contentId]);
    if (!rows[0] || rows[0].status !== "published") throw notFound("Story not found.");
    target = { id: rows[0].id, ownerId: rows[0].user_id, text: rows[0].title };
  } else {
    if (!UUID.test(contentId)) throw notFound("Review not found.");
    const { rows } = await pool.query("SELECT id, user_id, rating, comment, destination_id FROM reviews WHERE id = $1", [contentId]);
    if (!rows[0]) throw notFound("Review not found.");
    target = { id: rows[0].id, ownerId: rows[0].user_id, text: rows[0].comment || `${rows[0].rating}-star rating for ${rows[0].destination_id}` };
  }
  if (target.ownerId === user.id) throw forbidden("You cannot report your own content.");
  try {
    const { rows } = await pool.query(
      `INSERT INTO reports (reporter_id, content_type, content_id, content_excerpt, reason, description)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, status, created_at`,
      [user.id, contentType, target.id, excerpt(target.text), reason, description]
    );
    return { id: rows[0].id, status: rows[0].status, createdAt: rows[0].created_at };
  } catch (err) {
    if (err.code === "23505") throw conflict("ALREADY_REPORTED", "You have already reported this. Our moderators will take a look.");
    throw err;
  }
}

const LIST_SQL = `
  SELECT r.id, r.content_type, r.content_id, r.content_excerpt, r.reason, r.description, r.status,
         r.resolution_note, r.handled_at, r.created_at,
         ru.id AS reporter_id, ru.name AS reporter_name,
         hu.name AS handler_name,
         s.slug AS story_slug, s.title AS story_title, s.status AS story_status, su.name AS story_author,
         rv.rating, rv.comment, rv.destination_id AS review_destination, rvu.name AS review_author,
         (s.id IS NOT NULL OR rv.id IS NOT NULL) AS content_exists,
         (SELECT count(*)::int FROM reports x WHERE x.content_type = r.content_type AND x.content_id = r.content_id) AS report_count
  FROM reports r
  JOIN users ru ON ru.id = r.reporter_id
  LEFT JOIN users hu ON hu.id = r.handled_by
  LEFT JOIN stories s ON r.content_type = 'story' AND s.id = r.content_id
  LEFT JOIN users su ON su.id = s.user_id
  LEFT JOIN reviews rv ON r.content_type = 'review' AND rv.id = r.content_id
  LEFT JOIN users rvu ON rvu.id = rv.user_id`;

function shape(r) {
  return {
    id: r.id,
    contentType: r.content_type,
    contentId: r.content_id,
    excerpt: r.content_excerpt,
    reason: r.reason,
    description: r.description,
    status: r.status,
    resolutionNote: r.resolution_note,
    handledAt: r.handled_at,
    handledBy: r.handler_name,
    createdAt: r.created_at,
    reporter: { id: r.reporter_id, name: r.reporter_name },
    reportCount: r.report_count,
    contentExists: r.content_exists,
    content: r.content_type === "story"
      ? { slug: r.story_slug, title: r.story_title, status: r.story_status, author: r.story_author }
      : { rating: r.rating, comment: r.comment, destination: r.review_destination, author: r.review_author },
  };
}

export async function listReports(pool, { status, type, search, limit, offset }) {
  const w = where();
  if (status) w.add("r.status = ?", status);
  if (type) w.add("r.content_type = ?", type);
  if (search) w.add("(r.content_excerpt ILIKE ? OR ru.name ILIKE ? OR r.description ILIKE ?)", likePattern(search), likePattern(search), likePattern(search));
  const n = w.params.length;
  const [rows, count, counts] = await Promise.all([
    pool.query(`${LIST_SQL} ${w.sql()} ORDER BY r.created_at DESC LIMIT $${n + 1} OFFSET $${n + 2}`, [...w.params, limit, offset]),
    pool.query(`SELECT count(*)::int AS n FROM reports r JOIN users ru ON ru.id = r.reporter_id ${w.sql()}`, w.params),
    pool.query("SELECT status, count(*)::int AS n FROM reports GROUP BY status"),
  ]);
  return {
    reports: rows.rows.map(shape),
    total: count.rows[0].n,
    counts: Object.fromEntries(counts.rows.map((c) => [c.status, c.n])),
  };
}

export async function updateReportStatus(pool, admin, id, { status, note }) {
  if (!UUID.test(id)) throw notFound("Report not found.");
  const { rows } = await pool.query(
    `UPDATE reports SET status=$2, resolution_note=$3, handled_by=$4, handled_at=now() WHERE id=$1 RETURNING id`,
    [id, status, note, admin.id]
  );
  if (!rows[0]) throw notFound("Report not found.");
  await audit(pool, admin, `report.${status}`, "report", id, { note });
  return shape((await pool.query(`${LIST_SQL} WHERE r.id = $1`, [id])).rows[0]);
}

// Deletes the reported story/review and closes every open report about it, atomically.
export async function removeReportedContent(pool, admin, id) {
  if (!UUID.test(id)) throw notFound("Report not found.");
  return transaction(pool, async (db) => {
    const { rows } = await db.query("SELECT content_type, content_id FROM reports WHERE id = $1 FOR UPDATE", [id]);
    if (!rows[0]) throw notFound("Report not found.");
    const { content_type: type, content_id: contentId } = rows[0];
    const table = type === "story" ? "stories" : "reviews";
    const del = await db.query(`DELETE FROM ${table} WHERE id = $1`, [contentId]);
    if (!del.rowCount) throw badRequest("That content has already been removed.");
    const note = "Content removed by a moderator.";
    await db.query(
      `UPDATE reports SET status='resolved', resolution_note=$3, handled_by=$4, handled_at=now()
       WHERE content_type=$1 AND content_id=$2 AND status IN ('open','reviewing')`,
      [type, contentId, note, admin.id]
    );
    await audit(db, admin, `${type}.remove_from_report`, type, contentId, { reportId: id });
    return { ok: true };
  });
}
