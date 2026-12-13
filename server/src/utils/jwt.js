import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';

/** A session token. It is good only while the user's `tokenVersion` stays what it is now. */
export function signToken(user) {
  return jwt.sign({ sub: user.id, v: user.tokenVersion }, config.jwt.secret, { expiresIn: config.jwt.expiresIn });
}

/** Returns { userId, version }, or null when the token is missing, invalid or expired. */
export function verifyToken(token) {
  if (!token) return null;
  try {
    const { sub, v = 0 } = jwt.verify(token, config.jwt.secret);
    return sub ? { userId: sub, version: v } : null;
  } catch {
    return null;
  }
}
