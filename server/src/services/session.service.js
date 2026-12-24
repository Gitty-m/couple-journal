import { Op } from 'sequelize';
import { EndedSession } from '../models/index.js';

/** Sessions that were signed out of (see EndedSession): each token has its own id, so one device can sign out alone. */
export const sessionService = {
  async isEnded(sessionId) {
    return Boolean(sessionId) && (await EndedSession.count({ where: { id: sessionId } })) > 0;
  },

  /** `expiresAt`: when the token would expire anyway. Ending it twice is the same as once. */
  async end(sessionId, expiresAt) {
    await EndedSession.findOrCreate({ where: { id: sessionId }, defaults: { expiresAt } });
  },

  /** Forgets ended sessions whose tokens have expired, since those open nothing anyway. */
  async removeExpired() {
    await EndedSession.destroy({ where: { expiresAt: { [Op.lte]: new Date() } } });
  },
};
