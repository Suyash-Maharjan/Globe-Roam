export function pageParams(query, { defaultSize = 20, maxSize = 100 } = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const pageSize = Math.min(maxSize, Math.max(1, Number.parseInt(query.pageSize, 10) || defaultSize));
  return { page, pageSize, offset: (page - 1) * pageSize };
}

// Escape % _ \ so user text is matched literally inside ILIKE patterns.
export const likePattern = (s) => `%${String(s).trim().slice(0, 100).replace(/[\\%_]/g, "\\$&")}%`;

// Small helper to build "WHERE a AND b" with numbered parameters.
export function where() {
  const parts = [];
  const params = [];
  return {
    add(sql, ...values) {
      let i = 0;
      parts.push(sql.replace(/\?/g, () => `$${params.length + 1 + i++}`));
      params.push(...values);
    },
    sql: () => (parts.length ? `WHERE ${parts.join(" AND ")}` : ""),
    params,
  };
}
