import { authService } from '../services/auth.service.js';
import { recoveryService } from '../services/recovery.service.js';
import { sessionService } from '../services/session.service.js';
import { setAuthCookie, clearAuthCookie, readAuthCookie } from '../utils/authCookie.js';
import { rememberDevice } from '../utils/deviceCookie.js';

async function signIn(req, res, user, { isNewUser = false, linked = false } = {}) {
  setAuthCookie(res, await authService.issueToken(user, req.get('user-agent')));
  rememberDevice(req, res, user);
  res.status(isNewUser ? 201 : 200).json({ user, isNewUser, linked });
}

export const authController = {
  config(_req, res) {
    res.json(authService.getPublicConfig());
  },

  async register(req, res) {
    await signIn(req, res, await authService.register(req.body), { isNewUser: true });
  },

  async login(req, res) {
    await signIn(req, res, await authService.login(req.body));
  },

  async google(req, res) {
    const { user, isNewUser, linked } = await authService.loginWithGoogle(req.body.credential);
    await signIn(req, res, user, { isNewUser, linked });
  },

  /** A new password with a saved recovery code, and signed in here. */
  async recover(req, res) {
    await signIn(req, res, await recoveryService.recover(req.body));
  },

  async logout(req, res) {
    await authService.logout(readAuthCookie(req));
    clearAuthCookie(res);
    res.status(204).end();
  },

  async sessions(req, res) {
    res.json(await sessionService.list(req.user.id, req.sessionId));
  },

  /** Signs out one device. When it's this one, its cookie goes too. */
  async endSession(req, res) {
    await sessionService.endOne(req.user.id, req.params.sessionId);
    if (req.params.sessionId === req.sessionId) clearAuthCookie(res);
    res.status(204).end();
  },

  async logoutEverywhere(req, res) {
    const user = await authService.endAllSessions(req.user);
    clearAuthCookie(res);
    rememberDevice(req, res, user); // this browser is still the owner's own
    res.status(204).end();
  },
};
