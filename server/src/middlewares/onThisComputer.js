import { config } from '../config/index.js';
import { AppError } from '../utils/AppError.js';

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Whether the request comes from the computer the journal runs on, opened there as localhost: not from a phone
 * (Tailscale serve passes those on from this computer too, but under the journal's ts.net name and with forwarding
 * headers). Decided by the connection itself, not by req.ip, which trusts a forwarding header.
 */
export function isOnThisComputer(req) {
  const forwarded = ['x-forwarded-for', 'x-forwarded-host', 'forwarded', 'tailscale-user-login'].some(
    (header) => req.headers[header] !== undefined,
  );
  const host = (req.headers.host ?? '').replace(/:\d+$/, '').toLowerCase();
  return !forwarded && LOOPBACK.has(req.socket.remoteAddress) && LOCAL_HOSTS.has(host);
}

/** For what is done only at the computer itself: choosing which of its drives the backups go to. */
export function onThisComputer(req, _res, next) {
  if (!isOnThisComputer(req)) {
    throw AppError.forbidden(
      `את זה עושים במחשב שהיומן רץ עליו, כשהיומן פתוח בו בכתובת http://localhost:${config.port}`,
    );
  }
  next();
}
