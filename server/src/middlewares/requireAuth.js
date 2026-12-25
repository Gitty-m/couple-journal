import { readAuthCookie, setAuthCookie } from '../utils/authCookie.js';
import { AppError } from '../utils/AppError.js';
import { authService } from '../services/auth.service.js';

/** Loads the signed-in user onto req.user, or rejects with 401. */
export async function requireAuth(req, res, next) {
  const session = await authService.findSession(readAuthCookie(req));
  if (!session) throw AppError.unauthorized();

  req.user = session.user;
  req.sessionId = session.sessionId;
  const token = await authService.renew(session);
  if (token) setAuthCookie(res, token);
  next();
}
