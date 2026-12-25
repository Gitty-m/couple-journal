import { Op, UniqueConstraintError } from 'sequelize';
import { config } from '../config/index.js';
import { AppSetting, PushSubscription, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { encrypt, generateVapidKeys, vapidAuthorization } from '../utils/webPushCrypto.js';
import { sessionService } from './session.service.js';

/**
 * The push services of the browsers that can get reminders. A subscription anywhere else is refused, so the server
 * only ever sends to these, never to an address someone made up (a computer on the home network, say).
 */
const PUSH_HOSTS = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'];
const PUSH_HOST_ENDINGS = ['.push.apple.com', '.notify.windows.com'];

/** More than anyone has; the oldest goes when a new one comes. */
const MAX_DEVICES = 10;
/** A reminder no one could get within a day is no longer worth showing. */
const TTL_SECONDS = 24 * 60 * 60;
const SEND_TIMEOUT_MS = 10_000;
const KEPT_UNUSED_MS = 335 * 24 * 60 * 60 * 1000; // after its session ran out, 30 days

const VAPID_KEYS = 'vapid_keys';
const CONTACT = 'push_contact';

export function isPushEndpoint(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
  return PUSH_HOSTS.includes(url.hostname) || PUSH_HOST_ENDINGS.some((ending) => url.hostname.endsWith(ending));
}

/** The server's key pair, made once and kept in the database (a restore keeps phones that said yes working). */
async function vapidKeys() {
  const found = await AppSetting.findByPk(VAPID_KEYS);
  if (found) return JSON.parse(found.value);
  try {
    await AppSetting.create({ name: VAPID_KEYS, value: JSON.stringify(generateVapidKeys()) });
  } catch (err) {
    if (!(err instanceof UniqueConstraintError)) throw err; // Made at the same moment by another request
  }
  return JSON.parse((await AppSetting.findByPk(VAPID_KEYS)).value);
}

async function contact() {
  if (config.push.contact) return config.push.contact;
  return (await AppSetting.findByPk(CONTACT))?.value ?? 'mailto:journal@example.com';
}

/**
 * Still good: no one signed out of the session that made it, nor everywhere. A session that only ran out, because the
 * journal wasn't opened for a month, doesn't stop them: whoever counts on a reminder is who doesn't come to look.
 */
async function stillSignedIn(subscription, user) {
  if (!user || user.tokenVersion !== subscription.tokenVersion) return false;
  return !(subscription.sessionId && (await sessionService.isEnded(subscription.sessionId)));
}

export const pushService = {
  /** How a message leaves: fetch. Tests put a stand-in here, so no test talks to the network. */
  transport: (url, init) => fetch(url, init),

  async publicKey() {
    return (await vapidKeys()).publicKey;
  },

  /**
   * This browser now gets the user's reminders. `session` is the one it's signed in with: signing out stops them.
   * The same browser signed in as someone else before: it's theirs no more.
   */
  async subscribe(user, session, { endpoint, keys }, origin) {
    if (!isPushEndpoint(endpoint)) throw AppError.badRequest('הדפדפן הזה לא תומך בתזכורות');
    const values = {
      userId: user.id,
      p256dh: keys.p256dh,
      auth: keys.auth,
      sessionId: session?.sessionId ?? null,
      sessionExpiresAt: session?.expiresAt ?? null,
      tokenVersion: user.tokenVersion,
    };
    const existing = await PushSubscription.findOne({ where: { endpoint } });
    if (existing) await existing.update(values);
    else await PushSubscription.create({ endpoint, ...values });

    const devices = await PushSubscription.findAll({ where: { userId: user.id }, order: [['updatedAt', 'DESC']] });
    const extra = devices.slice(MAX_DEVICES).map((device) => device.id);
    if (extra.length) await PushSubscription.destroy({ where: { id: extra } });

    if (origin?.startsWith('https://')) await AppSetting.upsert({ name: CONTACT, value: origin });
  },

  /** Whether this browser of the user also tells when the partner adds something. */
  async setPartnerNews(user, endpoint, partnerNews) {
    const [changed] = await PushSubscription.update({ partnerNews }, { where: { userId: user.id, endpoint } });
    if (!changed) throw AppError.notFound('התזכורות לא מופעלות בדפדפן הזה');
  },

  async partnerNewsOf(user, endpoint) {
    const row = await PushSubscription.findOne({ where: { userId: user.id, endpoint } });
    return row ? row.partnerNews : null;
  },

  /** Only the user's own: an address that belongs to someone else stays. */
  async unsubscribe(user, endpoint) {
    await PushSubscription.destroy({ where: { userId: user.id, endpoint } });
  },

  async countFor(userId) {
    return PushSubscription.count({ where: { userId } });
  },

  /**
   * Sends `message` ({ title, body, url, tag }) to each browser of the user (with `onlyPartnerNews`, those that asked
   * for the partner's news). Encrypted for that browser alone, so
   * the push service that carries it can't read it. A browser that's gone, or whose session ended, is forgotten.
   * Returns { delivered, failed }: failed counts only those that may get it on another try.
   */
  async sendTo(userId, message, { onlyPartnerNews = false } = {}) {
    const [subscriptions, user] = await Promise.all([
      PushSubscription.findAll({ where: { userId, ...(onlyPartnerNews && { partnerNews: true }) } }),
      User.findByPk(userId),
    ]);
    const keys = await vapidKeys();
    const subject = await contact();
    const payload = JSON.stringify(message);
    let delivered = 0;
    let failed = 0;
    for (const subscription of subscriptions) {
      if (!(await stillSignedIn(subscription, user))) {
        await subscription.destroy();
        continue;
      }
      try {
        const response = await this.transport(subscription.endpoint, {
          method: 'POST',
          headers: {
            Authorization: vapidAuthorization(subscription.endpoint, keys, subject),
            'Content-Encoding': 'aes128gcm',
            'Content-Type': 'application/octet-stream',
            TTL: String(TTL_SECONDS),
            Urgency: 'normal',
          },
          body: encrypt(payload, subscription),
          redirect: 'error',
          signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
        });
        if (response.status === 404 || response.status === 410) await subscription.destroy();
        else if (response.status >= 200 && response.status < 300) delivered += 1;
        else {
          failed += 1;
          console.error(`A reminder was refused by ${new URL(subscription.endpoint).hostname}: ${response.status}`);
        }
      } catch (err) {
        failed += 1;
        console.error(`A reminder couldn't be sent to ${new URL(subscription.endpoint).hostname}: ${err.message}`);
      }
    }
    return { delivered, failed };
  },

  /** A browser no one opened the journal in for a year: whose it is now isn't known any more. */
  async removeOld() {
    await PushSubscription.destroy({ where: { sessionExpiresAt: { [Op.lt]: new Date(Date.now() - KEPT_UNUSED_MS) } } });
  },
};
