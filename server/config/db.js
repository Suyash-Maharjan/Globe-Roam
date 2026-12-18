import pg from "pg";
import { attachDatabasePool } from "@vercel/functions";

// Returns a pg Pool. A broken idle connection must not crash the process.
//
// On Vercel (Fluid compute) one function instance serves many requests at once and is frozen between
// them, so: keep the pool small (instances x max must stay under your database's connection limit),
// close idle connections quickly, and let attachDatabasePool close them before the instance suspends.
// Locally the larger defaults are unchanged.
export function createPool(databaseUrl) {
  const onVercel = Boolean(process.env.VERCEL);
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    max: onVercel ? Number(process.env.DB_POOL_MAX || 5) : 10,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: onVercel ? 5000 : 30000,
  });
  pool.on("error", (err) => {
    console.error("[db] idle client error:", err.message);
  });
  if (onVercel) attachDatabasePool(pool);
  return pool;
}
