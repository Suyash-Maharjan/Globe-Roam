import { forbidden, unauthorized } from "../utils/errors.js";
import { findUserById } from "../services/users.js";

// Loads the logged-in user (if any) from the session onto req.user.
export function attachUser(pool) {
  return async (req, _res, next) => {
    const id = req.session?.userId;
    if (!id) return next();
    const user = await findUserById(pool, id);
    // Deleted or deactivated accounts lose their session immediately, so protected features stop working.
    if (user?.isActive) req.user = user;
    else await new Promise((resolve) => req.session.destroy(resolve));
    next();
  };
}

export function requireAuth(req, _res, next) {
  if (!req.user) return next(unauthorized());
  next();
}

// Every /api/admin route sits behind this: (1) a valid session, then (2) the admin role.
export const requireAdmin = (req, res, next) => requireRole("admin")(req, res, next);

export function requireRole(role) {
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (req.user.role !== role) return next(forbidden("Administrator access required."));
    next();
  };
}
