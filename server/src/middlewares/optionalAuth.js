import { readAuthCookie } from '../utils/authCookie.js';
import { authService } from '../services/auth.service.js';

/** Loads the signed-in user onto req.user when there is one; anonymous visitors continue without it. */
export async function optionalAuth(req, _res, next) {
  req.user = await authService.findSessionUser(readAuthCookie(req));
  next();
}
