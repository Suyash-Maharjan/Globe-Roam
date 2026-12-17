import { forbidden, unauthorized } from "../utils/errors.js";
import { findUserById } from "../services/users.js";

// Loads the logged-in user (if any) from the session onto req.user.
export function attachUser(pool) {
  return async (req, _res, next) => {
    const id = req.session?.userId;
    if (!id) return next();
    const user = await findUserById(pool, id);
    if (user) req.user = user;
    else await new Promise((resolve) => req.session.destroy(resolve)); // account was deleted
    next();
  };
}

export function requireAuth(req, _res, next) {
  if (!req.user) return next(unauthorized());
  next();
}

export function requireRole(role) {
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (req.user.role !== role) return next(forbidden("Administrator access required."));
    next();
  };
}
