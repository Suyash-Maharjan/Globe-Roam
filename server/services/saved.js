export async function listSaved(pool, userId) {
  const { rows } = await pool.query(
    "SELECT destination_id, created_at FROM saved_destinations WHERE user_id = $1 ORDER BY created_at DESC",
    [userId]
  );
  return rows.map((r) => ({ destinationId: r.destination_id, savedAt: r.created_at }));
}

// Idempotent: saving twice leaves one row (UNIQUE (user_id, destination_id)).
export async function addSaved(pool, userId, destinationId) {
  await pool.query(
    "INSERT INTO saved_destinations (user_id, destination_id) VALUES ($1, $2) ON CONFLICT (user_id, destination_id) DO NOTHING",
    [userId, destinationId]
  );
}

export async function removeSaved(pool, userId, destinationId) {
  await pool.query("DELETE FROM saved_destinations WHERE user_id = $1 AND destination_id = $2", [userId, destinationId]);
}
