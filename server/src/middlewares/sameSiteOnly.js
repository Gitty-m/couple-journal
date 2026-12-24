import { AppError } from '../utils/AppError.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
/** What a browser says about who asked: the app itself, or the user typing an address. Anything else is a site. */
const OWN = new Set(['same-origin', 'none']);

/**
 * Refuses a request that changes something when the browser says another site sent it (Sec-Fetch-Site), even with the
 * user's cookie. SameSite=Lax alone lets another port of the same computer, or a page on a sister address, through.
 * A request with no such header (not from a browser, or a very old one) is left to the cookie's own rules.
 */
export function sameSiteOnly(req, _res, next) {
  const site = req.get('sec-fetch-site');
  if (!SAFE_METHODS.has(req.method) && site && !OWN.has(site)) throw AppError.forbidden('הבקשה הגיעה מאתר אחר');
  next();
}
