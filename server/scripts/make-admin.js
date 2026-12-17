// Promote a registered user to moderator: npm run user:admin -- someone@example.com
import { loadConfig } from "../config/env.js";
import { createPool } from "../config/db.js";

const email = process.argv[2];
if (!email) {
  console.error("Usage: npm run user:admin -- <email>");
  process.exit(1);
}
const pool = createPool(loadConfig().databaseUrl);
try {
  const { rowCount } = await pool.query("UPDATE users SET role = 'admin', updated_at = now() WHERE lower(email) = lower($1)", [email]);
  console.log(rowCount ? `${email} is now an admin.` : "No user with that email.");
} finally {
  await pool.end();
}
