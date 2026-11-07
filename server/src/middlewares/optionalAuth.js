import { verifyToken } from '../utils/jwt.js';
import { readAuthCookie } from '../utils/authCookie.js';
import { userService } from '../services/user.service.js';

/** Loads the signed-in user onto req.user when there is one; anonymous visitors continue without it. */
export async function optionalAuth(req, _res, next) {
  const userId = verifyToken(readAuthCookie(req));
  req.user = (userId && (await userService.findById(userId))) || null;
  next();
}
