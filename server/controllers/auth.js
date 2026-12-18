import * as users from "../services/users.js";
import { HttpError, badRequest, unauthorized } from "../utils/errors.js";

const regenerate = (req) => new Promise((resolve, reject) => req.session.regenerate((e) => (e ? reject(e) : resolve())));
const save = (req) => new Promise((resolve, reject) => req.session.save((e) => (e ? reject(e) : resolve())));
const destroy = (req) => new Promise((resolve, reject) => req.session.destroy((e) => (e ? reject(e) : resolve())));

// A fresh session id on every login/register prevents session fixation.
async function startSession(req, user) {
  await regenerate(req);
  req.session.userId = user.id;
  await save(req);
}

export function authController({ pool, config }) {
  return {
    async register(req, res) {
      const user = await users.createUser(pool, req.body, config.bcryptRounds);
      await startSession(req, user);
      res.status(201).json({ user });
    },

    async login(req, res) {
      const user = await users.verifyCredentials(pool, req.body.email, req.body.password, config.bcryptRounds);
      if (!user) throw unauthorized("Incorrect email or password.");
      if (!user.isActive) throw new HttpError(403, "ACCOUNT_DISABLED", "This account has been deactivated. Please contact Globe Roam support.");
      await startSession(req, user);
      res.json({ user });
    },

    async logout(req, res) {
      await destroy(req);
      res.clearCookie("globeroam.sid", { path: "/" });
      res.json({ ok: true });
    },

    // Anonymous visitors get { user: null } with 200, so the app can restore state on load quietly.
    me(req, res) {
      res.json({ user: req.user || null });
    },

    async getProfile(req, res) {
      res.json({ user: req.user, stats: await users.profileStats(pool, req.user.id) });
    },

    async updateProfile(req, res) {
      const user = await users.updateProfile(pool, req.user.id, req.body);
      res.json({ user });
    },

    async changePassword(req, res) {
      const { currentPassword, newPassword } = req.body;
      if (currentPassword === newPassword) throw badRequest("Please fix the highlighted fields.", { newPassword: "New password must be different from the current one." });
      const ok = await users.changePassword(pool, req.user.id, currentPassword, newPassword, config.bcryptRounds);
      if (!ok) throw badRequest("Please fix the highlighted fields.", { currentPassword: "Current password is incorrect." });
      await users.destroyOtherSessions(pool, req.user.id, req.sessionID);
      res.json({ ok: true, message: "Password changed. Other devices have been signed out." });
    },
  };
}
