import { storySlug } from "../utils/slug.js";
import { likePattern, where } from "../utils/pagination.js";
import { audit, transaction } from "./audit.js";

const SELECT = `
  SELECT s.id, s.slug, s.user_id, s.title, s.destination, s.category, s.description,
         s.cover_image, s.status, s.moderation_note, s.created_at, s.updated_at,
         u.name AS author_name, u.profile_picture AS author_avatar
  FROM stories s JOIN users u ON u.id = s.user_id`;

export function publicStory(row, { withContent = false, withNote = false } = {}) {
  const story = {
    id: row.id,
    slug: row.slug,
    title: row.title,
    destination: row.destination,
    category: row.category,
    summary: row.description,
    coverImage: row.cover_image,
    status: row.status,
    authorId: row.user_id,
    authorName: row.author_name,
    authorAvatar: row.author_avatar,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  if (withContent) story.content = row.content;
  if (withNote) story.moderationNote = row.moderation_note;
  return story;
}

const SELECT_WITH_CONTENT = SELECT.replace("s.cover_image,", "s.content, s.cover_image,");

export async function listPublished(pool, { destination, limit = 100 } = {}) {
  const params = [Math.min(Math.max(limit, 1), 200)];
  let where = "s.status = 'published'";
  if (destination) {
    params.push(destination);
    where += ` AND s.destination = $${params.length}`;
  }
  const { rows } = await pool.query(`${SELECT} WHERE ${where} ORDER BY s.created_at DESC LIMIT $1`, params);
  return rows.map((r) => publicStory(r));
}

export async function listByUser(pool, userId) {
  const { rows } = await pool.query(`${SELECT} WHERE s.user_id = $1 ORDER BY s.created_at DESC`, [userId]);
  return rows.map((r) => publicStory(r, { withNote: true }));
}

export async function getBySlug(pool, slug) {
  const { rows } = await pool.query(`${SELECT_WITH_CONTENT} WHERE s.slug = $1`, [slug]);
  return rows[0] || null;
}

export async function createStory(pool, userId, v) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const { rows } = await pool.query(
        `INSERT INTO stories (slug, user_id, title, destination, category, description, content, cover_image, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING slug`,
        [storySlug(v.title), userId, v.title, v.destination, v.category, v.summary, v.content, v.coverImage, v.status]
      );
      return publicStory(await getBySlug(pool, rows[0].slug), { withContent: true, withNote: true });
    } catch (err) {
      if (err.code === "23505" && /slug/.test(err.constraint || "")) continue; // slug collision: retry
      throw err;
    }
  }
  throw new Error("Could not generate a unique story link.");
}

// The WHERE clause includes user_id, so a non-owner can never update a row even if the
// controller check were skipped. A rejected story stays rejected until an admin changes it.
export async function updateStory(pool, slug, userId, v) {
  const { rows } = await pool.query(
    `UPDATE stories SET title=$3, destination=$4, category=$5, description=$6, content=$7, cover_image=$8,
            status = CASE WHEN status = 'rejected' THEN 'rejected' ELSE $9 END,
            updated_at = now()
     WHERE slug = $1 AND user_id = $2 RETURNING slug`,
    [slug, userId, v.title, v.destination, v.category, v.summary, v.content, v.coverImage, v.status]
  );
  return rows[0] ? publicStory(await getBySlug(pool, rows[0].slug), { withContent: true, withNote: true }) : null;
}

export async function deleteStory(pool, slug, userId) {
  const { rowCount } = await pool.query("DELETE FROM stories WHERE slug = $1 AND user_id = $2", [slug, userId]);
  return rowCount > 0;
}

// ---- Admin moderation ------------------------------------------------------------------

export async function adminList(pool, { search, destination, status, limit, offset }) {
  const w = where();
  if (status) w.add("s.status = ?", status);
  if (destination) w.add("s.destination = ?", destination);
  if (search) w.add("(s.title ILIKE ? OR u.name ILIKE ? OR u.email ILIKE ?)", likePattern(search), likePattern(search), likePattern(search));
  const n = w.params.length;
  const [rows, count, counts] = await Promise.all([
    pool.query(
      `SELECT s.slug, s.title, s.destination, s.category, s.description, s.cover_image, s.status, s.moderation_note,
              s.created_at, s.updated_at, u.id AS user_id, u.name AS author_name, u.email AS author_email,
              (SELECT count(*)::int FROM reports r WHERE r.content_type = 'story' AND r.content_id = s.id AND r.status IN ('open','reviewing')) AS open_reports
       FROM stories s JOIN users u ON u.id = s.user_id ${w.sql()}
       ORDER BY (s.status = 'pending') DESC, s.created_at DESC LIMIT $${n + 1} OFFSET $${n + 2}`,
      [...w.params, limit, offset]
    ),
    pool.query(`SELECT count(*)::int AS n FROM stories s JOIN users u ON u.id = s.user_id ${w.sql()}`, w.params),
    pool.query("SELECT status, count(*)::int AS n FROM stories GROUP BY status"),
  ]);
  return {
    total: count.rows[0].n,
    counts: Object.fromEntries(counts.rows.map((c) => [c.status, c.n])),
    stories: rows.rows.map((r) => ({
      slug: r.slug, title: r.title, destination: r.destination, category: r.category, summary: r.description,
      coverImage: r.cover_image, status: r.status, moderationNote: r.moderation_note,
      createdAt: r.created_at, updatedAt: r.updated_at, openReports: r.open_reports,
      author: { id: r.user_id, name: r.author_name, email: r.author_email },
    })),
  };
}

export async function adminGet(pool, slug) {
  const row = await getBySlug(pool, slug);
  if (!row) return null;
  const { rows } = await pool.query("SELECT email FROM users WHERE id = $1", [row.user_id]);
  return { ...publicStory(row, { withContent: true, withNote: true }), authorEmail: rows[0]?.email };
}

export async function setStatus(pool, admin, slug, status, note) {
  const story = await pool.query(
    "UPDATE stories SET status = $2, moderation_note = $3, updated_at = now() WHERE slug = $1 RETURNING id, slug",
    [slug, status, note]
  );
  if (!story.rows[0]) return null;
  await audit(pool, admin, `story.${status}`, "story", slug, { note });
  return adminGet(pool, slug);
}

// Removes an inappropriate story and closes the reports about it, atomically.
export async function adminRemove(pool, admin, slug) {
  return transaction(pool, async (db) => {
    const { rows } = await db.query("DELETE FROM stories WHERE slug = $1 RETURNING id, title", [slug]);
    if (!rows[0]) return false;
    await db.query(
      `UPDATE reports SET status = 'resolved', resolution_note = 'Content removed by a moderator.', handled_by = $2, handled_at = now()
       WHERE content_type = 'story' AND content_id = $1 AND status IN ('open','reviewing')`,
      [rows[0].id, admin.id]
    );
    await audit(db, admin, "story.remove", "story", slug, { title: rows[0].title });
    return true;
  });
}
