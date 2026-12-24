import { authService } from '../services/auth.service.js';
import { setAuthCookie, clearAuthCookie, readAuthCookie } from '../utils/authCookie.js';

function signIn(res, user, { isNewUser = false, linked = false } = {}) {
  setAuthCookie(res, authService.issueToken(user));
  res.status(isNewUser ? 201 : 200).json({ user, isNewUser, linked });
}

export const authController = {
  config(_req, res) {
    res.json(authService.getPublicConfig());
  },

  async register(req, res) {
    signIn(res, await authService.register(req.body), { isNewUser: true });
  },

  async login(req, res) {
    signIn(res, await authService.login(req.body));
  },

  async google(req, res) {
    const { user, isNewUser, linked } = await authService.loginWithGoogle(req.body.credential);
    signIn(res, user, { isNewUser, linked });
  },

  async logout(req, res) {
    await authService.logout(readAuthCookie(req));
    clearAuthCookie(res);
    res.status(204).end();
  },

  async logoutEverywhere(req, res) {
    await authService.endAllSessions(req.user);
    clearAuthCookie(res);
    res.status(204).end();
  },
};
