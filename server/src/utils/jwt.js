import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';

export function signToken(userId) {
  return jwt.sign({ sub: userId }, config.jwt.secret, { expiresIn: config.jwt.expiresIn });
}

/** Returns the user id, or null when the token is missing, invalid or expired. */
export function verifyToken(token) {
  if (!token) return null;
  try {
    return jwt.verify(token, config.jwt.secret).sub ?? null;
  } catch {
    return null;
  }
}
