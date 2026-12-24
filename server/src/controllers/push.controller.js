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
