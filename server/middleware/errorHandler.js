import { HttpError } from "../utils/errors.js";

const DB_DOWN_CODES = new Set(["ECONNREFUSED", "ENOTFOUND", "ETIMEDOUT", "ECONNRESET", "EAI_AGAIN", "57P01", "57P02", "57P03", "53300", "08000", "08001", "08003", "08004", "08006"]);

export function isDbDown(err) {
  if (!err) return false;
  const codes = [err.code, ...(Array.isArray(err.errors) ? err.errors.map((e) => e.code) : [])];
  if (codes.some((c) => DB_DOWN_CODES.has(c))) return true;
  return /timeout exceeded when trying to connect|Connection terminated|Client has encountered a connection error/i.test(err.message || "");
}

export function notFoundHandler(_req, _res, next) {
  next(new HttpError(404, "NOT_FOUND", "Endpoint not found."));
}

// Consistent error shape: { error: { code, message, fields? } }. Never leaks stack traces or SQL.
export function errorHandler(log = console.error) {
  // eslint-disable-next-line no-unused-vars
  return (err, req, res, _next) => {
    if (res.headersSent) return;
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: { code: err.code, message: err.message, fields: err.fields } });
    }
    if (err?.type === "entity.parse.failed") {
      return res.status(400).json({ error: { code: "BAD_JSON", message: "Request body is not valid JSON." } });
    }
    if (err?.type === "entity.too.large") {
      return res.status(413).json({ error: { code: "TOO_LARGE", message: "Request body is too large." } });
    }
    // PostgreSQL "data exception" class (22xxx): malformed input that slipped past validation, e.g. a NUL byte.
    if (typeof err?.code === "string" && err.code.startsWith("22")) {
      return res.status(400).json({ error: { code: "BAD_INPUT", message: "That request contained invalid data." } });
    }
    if (isDbDown(err)) {
      log(`[db] unavailable: ${err.code || err.message}`);
      return res.status(503).json({ error: { code: "DB_UNAVAILABLE", message: "The service is temporarily unavailable. Please try again shortly." } });
    }
    log(`[error] ${req.method} ${req.originalUrl}:`, err);
    res.status(500).json({ error: { code: "INTERNAL", message: "Something went wrong on our side." } });
  };
}
