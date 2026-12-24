import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';

/** The one algorithm tokens are signed with, and the only one accepted. */
const ALGORITHM = 'HS256';

/**
 * A session token, with an id of its own (`jti`), so this session can be ended alone (sessionService).
 * It is good only while the user's `tokenVersion` stays what it is now.
 */
export function signToken(user) {
  return jwt.sign({ sub: user.id, v: user.tokenVersion }, config.jwt.secret, {
    algorithm: ALGORITHM,
    expiresIn: config.jwt.expiresIn,
    jwtid: randomUUID(),
  });
}

/**
 * Returns { userId, version, sessionId, expiresAt }, or null when the token is missing, invalid or expired.
 * `sessionId` is null for a token made before sessions had their own id.
 */
export function verifyToken(token) {
  if (!token) return null;
  try {
    const { sub, v = 0, jti = null, exp } = jwt.verify(token, config.jwt.secret, { algorithms: [ALGORITHM] });
    return sub ? { userId: sub, version: v, sessionId: jti, expiresAt: new Date(exp * 1000) } : null;
  } catch {
    return null;
  }
}
