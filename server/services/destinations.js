import { seedDestinations } from "../../src/data/destinations.js";
import { conflict, notFound } from "../utils/errors.js";

export const destinationFromRow = (r) => ({
  ...r.data,
  slug: r.slug,
  name: r.name,
  province: r.province,
  region: r.region,
  categories: r.categories,
  isActive: r.is_active,
  position: r.position,
});

// Splits a destination object into the indexed columns and the JSON document.
function toColumns(d) {
  // eslint-disable-next-line no-unused-vars
  const { slug, name, province, region, categories, isActive, position, ...data } = d;
  return { name, province, region, categories, data };
}

// Seeds PostgreSQL from src/data/destinations.js exactly once (idempotent, never overwrites admin edits).
export async function seedDestinationsOnce(pool, log = () => {}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const done = await client.query("SELECT 1 FROM app_meta WHERE key = 'destinations_seeded' FOR UPDATE");
    if (!done.rowCount) {
      for (const [i, d] of seedDestinations.entries()) {
        const c = toColumns(d);
        await client.query(
          `INSERT INTO destinations (slug, name, province, region, categories, position, data)
           VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (slug) DO NOTHING`,
          [d.slug, c.name, c.province, c.region, c.categories, i, JSON.stringify(c.data)]
        );
      }
      await client.query("INSERT INTO app_meta (key, value) VALUES ('destinations_seeded', now()::text)");
      log(`seeded ${seedDestinations.length} destinations`);
    }
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function listDestinations(pool, { includeInactive = false } = {}) {
  const { rows } = await pool.query(
    `SELECT * FROM destinations ${includeInactive ? "" : "WHERE is_active"} ORDER BY position, name`
  );
  return rows.map(destinationFromRow);
}

export async function getDestinationRow(db, slug) {
  const { rows } = await db.query("SELECT * FROM destinations WHERE slug = $1", [slug]);
  return rows[0] ? destinationFromRow(rows[0]) : null;
}

export async function destinationExists(pool, slug, { activeOnly = true } = {}) {
  if (typeof slug !== "string") return false;
  const { rowCount } = await pool.query(
    `SELECT 1 FROM destinations WHERE slug = $1 ${activeOnly ? "AND is_active" : ""}`,
    [slug]
  );
  return rowCount > 0;
}

export async function createDestination(pool, d, adminId) {
  const c = toColumns(d);
  try {
    const { rows } = await pool.query(
      `INSERT INTO destinations (slug, name, province, region, categories, position, data, updated_by)
       VALUES ($1,$2,$3,$4,$5,(SELECT COALESCE(MAX(position), -1) + 1 FROM destinations),$6,$7) RETURNING *`,
      [d.slug, c.name, c.province, c.region, c.categories, JSON.stringify(c.data), adminId]
    );
    return destinationFromRow(rows[0]);
  } catch (err) {
    if (err.code === "23505") throw conflict("SLUG_TAKEN", "A destination with this URL name already exists.");
    throw err;
  }
}

// The slug never changes, so existing /destinations/:slug links, bookmarks and reviews stay valid.
export async function updateDestination(pool, slug, d, adminId) {
  const c = toColumns(d);
  const { rows } = await pool.query(
    `UPDATE destinations SET name=$2, province=$3, region=$4, categories=$5, data=$6, updated_at=now(), updated_by=$7
     WHERE slug=$1 RETURNING *`,
    [slug, c.name, c.province, c.region, c.categories, JSON.stringify(c.data), adminId]
  );
  if (!rows[0]) throw notFound("Destination not found.");
  return destinationFromRow(rows[0]);
}

export async function setDestinationActive(pool, slug, isActive, adminId) {
  if (!isActive) {
    const { rows } = await pool.query("SELECT count(*)::int AS n FROM destinations WHERE is_active AND slug <> $1", [slug]);
    if (rows[0].n === 0) throw conflict("LAST_DESTINATION", "At least one destination must stay active.");
  }
  const { rows } = await pool.query(
    "UPDATE destinations SET is_active=$2, updated_at=now(), updated_by=$3 WHERE slug=$1 RETURNING *",
    [slug, isActive, adminId]
  );
  if (!rows[0]) throw notFound("Destination not found.");
  return destinationFromRow(rows[0]);
}

export async function destinationUsage(pool) {
  const { rows } = await pool.query(`
    SELECT d.slug,
      (SELECT count(*)::int FROM reviews r WHERE r.destination_id = d.slug) AS reviews,
      (SELECT count(*)::int FROM stories s WHERE s.destination = d.slug AND s.status = 'published') AS stories,
      (SELECT count(*)::int FROM saved_destinations v WHERE v.destination_id = d.slug) AS saves
    FROM destinations d`);
  return Object.fromEntries(rows.map((r) => [r.slug, { reviews: r.reviews, stories: r.stories, saves: r.saves }]));
}
