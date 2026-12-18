export const SETTING_DEFAULTS = { require_story_approval: true };

export async function getSettings(db) {
  const { rows } = await db.query("SELECT key, value FROM app_settings");
  const out = { ...SETTING_DEFAULTS };
  for (const r of rows) if (r.key in SETTING_DEFAULTS) out[r.key] = r.value;
  return out;
}

export async function setSetting(db, key, value, adminId) {
  await db.query(
    `INSERT INTO app_settings (key, value, updated_by) VALUES ($1, $2, $3)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now(), updated_by = EXCLUDED.updated_by`,
    [key, JSON.stringify(value), adminId]
  );
}
