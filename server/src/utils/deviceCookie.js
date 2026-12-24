import crypto from 'node:crypto';
import { config } from '../config/index.js';

/**
 * "This browser has signed in to this account before": a signed cookie that outlives signing out, and lets its owner
 * past the per-account limit on wrong passwords (accountGuessLimiter). Someone guessing a password from elsewhere is
 * stopped, while the owner, on a device they used before, can still sign in. It opens nothing by itself: the password is
 * still checked. Several accounts may sign in on one browser, so it keeps a few, newest first.
 */
const NAME = 'zugi_device';
const KEEP = 5;
const MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

const options = { httpOnly: true, sameSite: 'lax', secure: config.isProduction, path: '/api/auth' };
const sign = (email) =>
  crypto.createHmac('sha256', config.jwt.secret).update(`device:${email}`).digest('base64url').slice(0, 32);
const marksOf = (req) =>
  String(req.cookies?.[NAME] ?? '')
    .split('.')
    .filter(Boolean);
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Marks this browser as one that signed in to `email` (already lower case). Call after the auth cookie. */
export function rememberDevice(req, res, email) {
  if (!email) return;
  const mark = sign(email);
  const marks = [mark, ...marksOf(req).filter((m) => m !== mark)].slice(0, KEEP);
  res.cookie(NAME, marks.join('.'), { ...options, maxAge: MAX_AGE_MS });
}

/** Whether this browser signed in to `email` before. */
export function knowsDevice(req, email) {
  if (!email) return false;
  const mark = sign(email);
  return marksOf(req).some((m) => same(m, mark));
}
