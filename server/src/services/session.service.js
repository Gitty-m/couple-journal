import { Op } from 'sequelize';
import { EndedSession, OpenSession } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { deviceName } from '../utils/deviceName.js';

/** How seldom a session's "last seen" is written: an hour is enough to tell an old device from one in use. */
const SEEN_EVERY_MS = 60 * 60 * 1000;

/**
 * Signed-in devices (OpenSession) and sessions that were signed out of (EndedSession). Each token has its own id, so
 * one device can sign out alone, also from another device.
 */
export const sessionService = {
  async isEnded(sessionId) {
    return Boolean(sessionId) && (await EndedSession.count({ where: { id: sessionId } })) > 0;
  },

  /** A new session on the device whose browser sent `userAgent`. */
  async open(userId, { sessionId, expiresAt }, userAgent) {
    if (!sessionId) return;
    const now = new Date();
    await OpenSession.create({ id: sessionId, userId, device: deviceName(userAgent), lastSeenAt: now, expiresAt });
  },

  /** The session was used now. Written at most once an hour. */
  async seen(sessionId) {
    if (!sessionId) return;
    const now = new Date();
    await OpenSession.update(
      { lastSeenAt: now },
      { where: { id: sessionId, lastSeenAt: { [Op.lt]: new Date(now - SEEN_EVERY_MS) } } },
    );
  },

  /** `expiresAt`: when the token would expire anyway. Ending it twice is the same as once. */
  async end(sessionId, expiresAt) {
    await EndedSession.findOrCreate({ where: { id: sessionId }, defaults: { expiresAt } });
    await OpenSession.destroy({ where: { id: sessionId } });
  },

  /** Every session of the account ended at once (its tokenVersion moved on): none is listed any more. */
  async forgetAll(userId) {
    await OpenSession.destroy({ where: { userId } });
  },

  /** The account's signed-in devices, the most recently used first: { id, device, createdAt, lastSeenAt, current }. */
  async list(userId, currentId) {
    const open = await OpenSession.findAll({
      where: { userId, expiresAt: { [Op.gt]: new Date() } },
      order: [
        ['lastSeenAt', 'DESC'],
        ['createdAt', 'DESC'],
      ],
    });
    return open.map(({ id, device, createdAt, lastSeenAt }) => ({
      id,
      device,
      createdAt,
      lastSeenAt,
      current: id === currentId,
    }));
  },

  /** Signs one of the account's devices out. Someone else's session, or one already gone, is not found. */
  async endOne(userId, sessionId) {
    const open = await OpenSession.findOne({ where: { id: sessionId, userId } });
    if (!open) throw AppError.notFound('המכשיר הזה כבר לא מחובר');
    await this.end(open.id, open.expiresAt);
  },

  /** Forgets ended sessions whose tokens have expired, since those open nothing anyway, and expired devices. */
  async removeExpired() {
    const now = new Date();
    await EndedSession.destroy({ where: { expiresAt: { [Op.lte]: now } } });
    await OpenSession.destroy({ where: { expiresAt: { [Op.lte]: now } } });
  },
};
