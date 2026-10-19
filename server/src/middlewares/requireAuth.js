import { verifyToken } from '../utils/jwt.js';
import { readAuthCookie } from '../utils/authCookie.js';
import { AppError } from '../utils/AppError.js';
import { userService } from '../services/user.service.js';

/** Loads the signed-in user onto req.user, or rejects with 401. */
export async function requireAuth(req, _res, next) {
  const userId = verifyToken(readAuthCookie(req));
  const user = userId && (await userService.findById(userId));
  if (!user) throw AppError.unauthorized();

  req.user = user;
  next();
}
