import { config } from '../config/index.js';

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: config.isProduction,
  path: '/',
};

export function setAuthCookie(res, token) {
  res.cookie(config.auth.cookieName, token, { ...cookieOptions, maxAge: config.auth.cookieMaxAgeMs });
}

export function clearAuthCookie(res) {
  res.clearCookie(config.auth.cookieName, cookieOptions);
}

export function readAuthCookie(req) {
  return req.cookies?.[config.auth.cookieName];
}
