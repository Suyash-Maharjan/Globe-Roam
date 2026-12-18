// Records important administrative actions. `db` may be the pool or a transaction client.
export async function audit(db, admin, action, targetType, targetId, details = {}) {
  await db.query(
    "INSERT INTO audit_log (admin_id, admin_name, action, target_type, target_id, details) VALUES ($1,$2,$3,$4,$5,$6)",
    [admin.id, admin.name, action, targetType, String(targetId ?? ""), JSON.stringify(details)]
  );
}

export async function listAudit(pool, { limit, offset }) {
  const [rows, count] = await Promise.all([
    pool.query(
      `SELECT id, admin_id, admin_name, action, target_type, target_id, details, created_at
       FROM audit_log ORDER BY created_at DESC, id DESC LIMIT $1 OFFSET $2`,
      [limit, offset]
    ),
    pool.query("SELECT count(*)::int AS n FROM audit_log"),
  ]);
  return {
    total: count.rows[0].n,
    entries: rows.rows.map((r) => ({
      id: r.id, adminId: r.admin_id, adminName: r.admin_name, action: r.action,
      targetType: r.target_type, targetId: r.target_id, details: r.details, createdAt: r.created_at,
    })),
  };
}

// Run fn(client) inside BEGIN/COMMIT (ROLLBACK on error).
export async function transaction(pool, fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
