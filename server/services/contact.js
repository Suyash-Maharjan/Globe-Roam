import { likePattern, where } from "../utils/pagination.js";
import { notFound } from "../utils/errors.js";
import { audit } from "./audit.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const shape = (r) => ({ id: r.id, name: r.name, email: r.email, subject: r.subject, message: r.message, status: r.status, createdAt: r.created_at, updatedAt: r.updated_at });

export async function createMessage(pool, { name, email, subject, message }) {
  await pool.query("INSERT INTO contact_messages (name, email, subject, message) VALUES ($1,$2,$3,$4)", [name, email, subject, message]);
}

export async function listMessages(pool, { status, search, limit, offset }) {
  const w = where();
  if (status) w.add("status = ?", status);
  if (search) w.add("(name ILIKE ? OR email ILIKE ? OR subject ILIKE ? OR message ILIKE ?)", ...Array(4).fill(likePattern(search)));
  const n = w.params.length;
  const [rows, count, counts] = await Promise.all([
    pool.query(`SELECT * FROM contact_messages ${w.sql()} ORDER BY created_at DESC LIMIT $${n + 1} OFFSET $${n + 2}`, [...w.params, limit, offset]),
    pool.query(`SELECT count(*)::int AS n FROM contact_messages ${w.sql()}`, w.params),
    pool.query("SELECT status, count(*)::int AS n FROM contact_messages GROUP BY status"),
  ]);
  return { messages: rows.rows.map(shape), total: count.rows[0].n, counts: Object.fromEntries(counts.rows.map((c) => [c.status, c.n])) };
}

export async function getMessage(pool, id) {
  if (!UUID.test(id)) throw notFound("Message not found.");
  const { rows } = await pool.query("SELECT * FROM contact_messages WHERE id = $1", [id]);
  if (!rows[0]) throw notFound("Message not found.");
  return shape(rows[0]);
}

export async function setMessageStatus(pool, admin, id, status) {
  if (!UUID.test(id)) throw notFound("Message not found.");
  const { rows } = await pool.query("UPDATE contact_messages SET status=$2, updated_at=now() WHERE id=$1 RETURNING *", [id, status]);
  if (!rows[0]) throw notFound("Message not found.");
  await audit(pool, admin, `contact.${status}`, "contact_message", id);
  return shape(rows[0]);
}
