import { authService } from '../services/auth.service.js';
import { setAuthCookie, clearAuthCookie, readAuthCookie } from '../utils/authCookie.js';
import { rememberDevice } from '../utils/deviceCookie.js';

function signIn(req, res, user, { isNewUser = false, linked = false } = {}) {
  setAuthCookie(res, authService.issueToken(user));
  rememberDevice(req, res, user.email);
  res.status(isNewUser ? 201 : 200).json({ user, isNewUser, linked });
}

export const authController = {
  config(_req, res) {
    res.json(authService.getPublicConfig());
  },

  async register(req, res) {
    signIn(req, res, await authService.register(req.body), { isNewUser: true });
  },

  async login(req, res) {
    signIn(req, res, await authService.login(req.body));
  },

  async google(req, res) {
    const { user, isNewUser, linked } = await authService.loginWithGoogle(req.body.credential);
    signIn(req, res, user, { isNewUser, linked });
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
