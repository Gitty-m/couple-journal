import { pushService } from '../services/push.service.js';
import { readAuthCookie } from '../utils/authCookie.js';
import { verifyToken } from '../utils/jwt.js';

export const pushController = {
  async key(_req, res) {
    res.json({ publicKey: await pushService.publicKey() });
  },

  async subscribe(req, res) {
    const session = verifyToken(readAuthCookie(req));
    await pushService.subscribe(req.user, session, req.body, req.get('origin'));
    res.status(204).end();
  },

  /** Whether this browser (by its endpoint) hears of the partner's additions: null when it has no reminders. */
  async partnerNews(req, res) {
    res.json({ partnerNews: await pushService.partnerNewsOf(req.user, req.body.endpoint) });
  },

  async setPartnerNews(req, res) {
    await pushService.setPartnerNews(req.user, req.body.endpoint, req.body.partnerNews);
    res.status(204).end();
  },

  async unsubscribe(req, res) {
    await pushService.unsubscribe(req.user, req.body.endpoint);
    res.status(204).end();
  },

  /** "שלחו הודעת ניסיון": to every device of this user that has reminders on. */
  async test(req, res) {
    const result = await pushService.sendTo(req.user.id, {
      title: 'יומן זוגי',
      body: 'ככה תיראה תזכורת לפני אירוע',
      url: '/settings',
      tag: 'test',
    });
    res.json({ ...result, devices: await pushService.countFor(req.user.id) });
  },
};
