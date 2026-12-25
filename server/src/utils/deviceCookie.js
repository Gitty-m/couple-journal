import crypto from 'node:crypto';
import { config } from '../config/index.js';

/**
 * "This browser has signed in to this account before": a signed cookie that outlives signing out, and lets its owner
 * past the per-account limit on wrong passwords (accountGuessLimiter). Someone guessing a password from elsewhere is
 * stopped, while the owner, on a device they used before, can still sign in. It opens nothing by itself: the password is
 * still checked. Several accounts may sign in on one browser, so it keeps a few, newest first. A mark is of the account
 * as it was: once its sessions were all ended (a new password, "sign out everywhere"), marks from before are worth
 * nothing, so a browser that isn't trusted any more isn't let past either.
 */
const NAME = 'zugi_known';
const KEEP = 5;
const MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

const options = { httpOnly: true, sameSite: 'lax', secure: config.isProduction, path: '/api' };
const sign = ({ id, tokenVersion }) =>
  crypto
    .createHmac('sha256', config.jwt.secret)
    .update(`device:${id}:${tokenVersion}`)
    .digest('base64url')
    .slice(0, 32);
const marksOf = (req) =>
  String(req.cookies?.[NAME] ?? '')
    .split('.')
    .filter(Boolean);
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Marks this browser as one that signed in to `user`'s account. Call after the auth cookie. */
export function rememberDevice(req, res, user) {
  const mark = sign(user);
  const marks = [mark, ...marksOf(req).filter((m) => m !== mark)].slice(0, KEEP);
  res.cookie(NAME, marks.join('.'), { ...options, maxAge: MAX_AGE_MS });
}

/** Whether this browser signed in to `user`'s account before (null: there is no such account). */
export function knowsDevice(req, user) {
  if (!user) return false;
  const mark = sign(user);
  return marksOf(req).some((m) => same(m, mark));
}
