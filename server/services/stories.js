import { storySlug } from "../utils/slug.js";

const SELECT = `
  SELECT s.id, s.slug, s.user_id, s.title, s.destination, s.category, s.description,
         s.cover_image, s.status, s.created_at, s.updated_at,
         u.name AS author_name, u.profile_picture AS author_avatar
  FROM stories s JOIN users u ON u.id = s.user_id`;

export function publicStory(row, { withContent = false } = {}) {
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
  return rows.map((r) => publicStory(r));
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
      return publicStory(await getBySlug(pool, rows[0].slug), { withContent: true });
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
  return rows[0] ? publicStory(await getBySlug(pool, rows[0].slug), { withContent: true }) : null;
}

export async function deleteStory(pool, slug, userId) {
  const { rowCount } = await pool.query("DELETE FROM stories WHERE slug = $1 AND user_id = $2", [slug, userId]);
  return rowCount > 0;
}

export async function setStatus(pool, slug, status) {
  const { rows } = await pool.query("UPDATE stories SET status = $2, updated_at = now() WHERE slug = $1 RETURNING slug", [slug, status]);
  return rows[0] ? publicStory(await getBySlug(pool, rows[0].slug), { withContent: true }) : null;
}
