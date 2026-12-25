import { Op } from 'sequelize';
import { Event, Idea, Memory, SpaceMember, User } from '../models/index.js';
import { pushService } from './push.service.js';

/** How many of the partner's additions are listed; the count says how many there are in all. */
const MAX_ITEMS = 8;
/** One notice at most in this time for each partner, however much the other adds (an import adds many at once). */
const QUIET_MS = 10 * 60 * 1000;
const lastTold = new Map();

/** The other member of a couple journal, or null (a personal journal, or a partner who left). */
async function partnerOf(space, userId) {
  if (space.type !== 'couple') return null;
  const other = await SpaceMember.findOne({
    where: { spaceId: space.id, userId: { [Op.ne]: userId } },
    include: [{ model: User, attributes: ['id', 'name'] }],
  });
  return other?.User ?? null;
}

const newest = (a, b) => b.at - a.at;

/**
 * "What's new from the partner": what the partner added to the couple journal since this member last looked, and a
 * notice on the phone when they add something (for browsers that asked: push_subscriptions.partner_news).
 */
export const newsService = {
  async news(space, userId) {
    const partner = await partnerOf(space, userId);
    if (!partner) return { partnerName: null, count: 0, items: [] };
    const me = await SpaceMember.findOne({ where: { spaceId: space.id, userId } });
    // The first look starts the count: what was there before isn't news
    if (!me.seenAt) {
      await me.update({ seenAt: new Date() });
      return { partnerName: partner.name, count: 0, items: [] };
    }
    const where = { spaceId: space.id, createdBy: partner.id, createdAt: { [Op.gt]: me.seenAt } };
    const order = [['createdAt', 'DESC']];
    const [memories, events, ideas] = await Promise.all([
      Memory.findAll({ where, order, attributes: ['id', 'title', 'date', 'createdAt'] }),
      Event.findAll({ where, order, attributes: ['id', 'title', 'date', 'type', 'createdAt'] }),
      Idea.findAll({ where, order, attributes: ['id', 'text', 'category', 'createdAt'] }),
    ]);
    const items = [
      ...memories.map((m) => ({ kind: 'memory', id: m.id, title: m.title, date: m.date, at: m.createdAt })),
      ...events.map((e) => ({ kind: 'event', id: e.id, title: e.title, date: e.date, type: e.type, at: e.createdAt })),
      ...ideas.map((i) => ({ kind: 'idea', id: i.id, title: i.text, category: i.category, at: i.createdAt })),
    ].sort(newest);
    return { partnerName: partner.name, since: me.seenAt, count: items.length, items: items.slice(0, MAX_ITEMS) };
  },

  async markSeen(space, userId) {
    await SpaceMember.update({ seenAt: new Date() }, { where: { spaceId: space.id, userId } });
  },

  /**
   * `user` added `what` ({ kind: 'memory' | 'event', id, title, count }) to a couple journal: the partner's browsers
   * that asked for it hear of it. Never fails the request it follows.
   */
  async tell(space, user, what) {
    try {
      const partner = await partnerOf(space, user.id);
      if (!partner) return;
      const now = Date.now();
      if (now - (lastTold.get(partner.id) ?? 0) < QUIET_MS) return;
      lastTold.set(partner.id, now);
      const who = user.name || 'בן/בת הזוג';
      let body = `${who}: ${what.kind === 'event' ? 'אירוע חדש' : 'חוויה חדשה'}, ${what.title}`;
      if (what.count > 1) body = `${who}: ${what.count} חוויות חדשות ביומן`;
      if (what.kind === 'answer') body = `${who} ענה/תה על שאלת היום. התשובה נפתחת כשגם את/ה עונה`;
      let url = '/memories';
      if (what.kind === 'event') url = '/events';
      else if (what.kind === 'answer') url = '/';
      else if (what.count === 1 && what.id) url = `/memories/${what.id}`;
      await pushService.sendTo(
        partner.id,
        { title: 'יומן זוגי', body, url, tag: 'partner-news' },
        { onlyPartnerNews: true },
      );
    } catch (err) {
      console.error(`The partner wasn't told of something new: ${err.message}`);
    }
  },

  /** For tests: each starts with no quiet time. */
  forgetQuiet() {
    lastTold.clear();
  },
};
