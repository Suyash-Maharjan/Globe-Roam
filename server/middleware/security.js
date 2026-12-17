import { HttpError } from "../utils/errors.js";

const UNSAFE = new Set(["POST", "PUT", "PATCH", "DELETE"]);

// CSRF defence for cookie-authenticated requests, in layers:
//  1. The session cookie is SameSite=Lax (cross-site POST/PUT/DELETE never carry it).
//  2. This middleware requires the Origin (or Referer) of every state-changing request
//     to be one of CLIENT_ORIGIN. Browsers always send Origin on these requests.
//  3. Bodies must be JSON, which a plain cross-site <form> cannot send.
export function originCheck(allowedOrigins) {
  const allowed = new Set(allowedOrigins);
  return (req, _res, next) => {
    if (!UNSAFE.has(req.method)) return next();
    let origin = req.get("origin");
    if (!origin && req.get("referer")) {
      try {
        origin = new URL(req.get("referer")).origin;
      } catch {
        origin = null;
      }
    }
    if (!origin || !allowed.has(origin)) {
      return next(new HttpError(403, "BAD_ORIGIN", "Request blocked: untrusted origin."));
    }
    const hasBody = Number(req.get("content-length") || 0) > 0 || req.get("transfer-encoding");
    if (hasBody && !req.is("application/json")) {
      return next(new HttpError(415, "UNSUPPORTED_MEDIA", "Send JSON (Content-Type: application/json)."));
    }
    next();
  };
}
