import bcrypt from "bcrypt";
import { conflict } from "../utils/errors.js";

// Public shape of a user. password_hash is never selected into this object.
export function publicUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    profilePicture: row.profile_picture,
    role: row.role,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const COLS = "id, name, email, profile_picture, role, is_active, created_at, updated_at";

export async function findUserById(pool, id) {
  const { rows } = await pool.query(`SELECT ${COLS} FROM users WHERE id = $1`, [id]);
  return rows[0] ? publicUser(rows[0]) : null;
}

export async function createUser(pool, { name, email, password }, rounds) {
  const passwordHash = await bcrypt.hash(password, rounds);
  try {
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING ${COLS}`,
      [name, email, passwordHash]
    );
    return publicUser(rows[0]);
  } catch (err) {
    if (err.code === "23505") throw conflict("EMAIL_TAKEN", "An account with this email already exists.");
    throw err;
  }
}

let dummyHash;
// Verifies credentials. Runs a bcrypt compare even for unknown emails so response
// time does not reveal whether an account exists.
export async function verifyCredentials(pool, email, password, rounds) {
  const { rows } = await pool.query(`SELECT ${COLS}, password_hash FROM users WHERE lower(email) = lower($1)`, [email]);
  const row = rows[0];
  dummyHash ??= await bcrypt.hash("globe-roam-dummy-password", rounds);
  const ok = await bcrypt.compare(password, row ? row.password_hash : dummyHash);
  return row && ok ? publicUser(row) : null;
}

export async function updateProfile(pool, id, { name, profilePicture }) {
  const { rows } = await pool.query(
    `UPDATE users SET name = $2, profile_picture = $3, updated_at = now() WHERE id = $1 RETURNING ${COLS}`,
    [id, name, profilePicture]
  );
  return rows[0] ? publicUser(rows[0]) : null;
}

// Returns true if the current password matched and the new one was saved.
export async function changePassword(pool, id, currentPassword, newPassword, rounds) {
  const { rows } = await pool.query("SELECT password_hash FROM users WHERE id = $1", [id]);
  if (!rows[0] || !(await bcrypt.compare(currentPassword, rows[0].password_hash))) return false;
  const hash = await bcrypt.hash(newPassword, rounds);
  await pool.query("UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1", [id, hash]);
  return true;
}

export async function profileStats(pool, id) {
  const { rows } = await pool.query(
    `SELECT
       (SELECT count(*)::int FROM stories WHERE user_id = $1) AS stories,
       (SELECT count(*)::int FROM saved_destinations WHERE user_id = $1) AS saved,
       (SELECT count(*)::int FROM reviews WHERE user_id = $1) AS reviews`,
    [id]
  );
  return rows[0];
}

// Sign the user out on every other device (used after a password change).
export async function destroyOtherSessions(pool, userId, keepSid) {
  await pool.query(`DELETE FROM "session" WHERE sess ->> 'userId' = $1 AND sid <> $2`, [userId, keepSid]);
}
