import { Op } from 'sequelize';
import { Event, Idea, Memory, MemoryComment, Space, SpaceMember, User } from '../models/index.js';
import { pushService } from './push.service.js';

/** How many of the partner's additions are listed; the count says how many there are in all. */
const MAX_ITEMS = 8;
/** One notice at most in this time for each partner, however much the other adds (an import adds many at once). */
const QUIET_MS = 10 * 60 * 1000;
const lastTold = new Map();
/** What came in the quiet time, by partner: told in one notice when it ends. { count, first, since, timer } */
const waiting = new Map();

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
/** When a row came to the couple journal: written there, or brought from its writer's own (crud.move). */
const cameAt = (row) => row.sharedAt ?? row.createdAt;

/** What a notice on the phone says, and where it leads. A comment's own words stay in the journal. */
const NOTICES = {
  memory: ({ who, title, count }) =>
    count > 1 ? `${who}: ${count} חוויות חדשות ביומן` : `${who}: חוויה חדשה, ${title}`,
  event: ({ who, title }) => `${who}: אירוע חדש, ${title}`,
  idea: ({ who, title }) => `${who}: רעיון חדש, ${title}`,
  comment: ({ who, title }) => `${who}: תגובה על ${title}`,
  answer: ({ who }) => `${who}: תשובה לשאלת היום. היא נפתחת אחרי שיש תשובה גם ממך`,
  answered: ({ who }) => `${who}: יש תשובה לשאלת היום, ועכשיו שתי התשובות פתוחות`,
  several: ({ who, count }) => `${who}: עוד ${count} דברים חדשים ביומן`,
};
const urlOf = ({ kind, id, count }) => {
  if ((kind === 'memory' && count === 1 && id) || kind === 'comment') return `/memories/${id}`;
  return { memory: '/memories', event: '/events', idea: '/ideas' }[kind] ?? '/';
};

/** Sends a notice of `what` to the partner. Answers whether it got to any of their browsers. */
async function send(partner, user, what) {
  const who = user.name || 'מהיומן הזוגי';
  const message = { title: 'יומן זוגי', body: NOTICES[what.kind]({ ...what, who }), url: urlOf(what) };
  const { delivered } = await pushService.sendTo(
    partner.id,
    { ...message, tag: 'partner-news' },
    { onlyPartnerNews: true },
  );
  return delivered > 0;
}

/**
 * Sends it now, and starts the quiet time. One that got nowhere (the push service was down, nobody asked for notices)
 * leaves no quiet time behind it, so the next one goes out.
 */
async function sendAndRest(partner, user, what) {
  const now = Date.now();
  lastTold.set(partner.id, now);
  let arrived = false;
  try {
    arrived = await send(partner, user, what);
  } finally {
    if (!arrived && lastTold.get(partner.id) === now) lastTold.delete(partner.id);
  }
}

/** The quiet time ended: what came in it, unless the partner looked meanwhile. */
async function tellWaiting(space, partner, user) {
  const { count, first, since } = waiting.get(partner.id);
  waiting.delete(partner.id);
  const members = await SpaceMember.findAll({ where: { spaceId: space.id, userId: [partner.id, user.id] } });
  const seenAt = members.find((member) => member.userId === partner.id)?.seenAt;
  if (members.length < 2 || (seenAt && seenAt >= since)) return; // Not together any more, or already seen
  await sendAndRest(partner, user, count === 1 ? first : { kind: 'several', count });
}

function keepForLater(space, partner, user, what) {
  const kept = waiting.get(partner.id);
  if (kept) {
    kept.count += what.count ?? 1;
    return;
  }
  const rest = lastTold.get(partner.id) + QUIET_MS - Date.now();
  const timer = setTimeout(() => {
    tellWaiting(space, partner, user).catch((err) => console.error(`A waiting notice wasn't sent: ${err.message}`));
  }, rest);
  timer.unref(); // It doesn't keep a server that is closing
  waiting.set(partner.id, { count: what.count ?? 1, first: what, since: new Date(), timer });
}

/**
 * "What's new from the partner": what the partner added to the couple journal, brought there from their own or wrote in a
 * comment since this member last looked, and a
 * notice on the phone when they add something (for browsers that asked: push_subscriptions.partner_news).
 */
export const newsService = {
  async news(space, userId) {
    const partner = await partnerOf(space, userId);
    if (!partner) return { partnerName: null, count: 0, items: [] };
    const me = await SpaceMember.findOne({ where: { spaceId: space.id, userId } });
    // Before the first look, the count starts when the two were connected: what came before isn't news
    const since = me.seenAt ?? (await SpaceMember.max('createdAt', { where: { spaceId: space.id } }));
    const isNew = { [Op.gt]: since };
    const where = {
      spaceId: space.id,
      createdBy: partner.id,
      [Op.or]: [{ createdAt: isNew }, { sharedAt: isNew }],
    };
    const [memories, events, ideas, comments] = await Promise.all([
      Memory.findAll({ where, attributes: ['id', 'title', 'date', 'createdAt', 'sharedAt'] }),
      Event.findAll({ where, attributes: ['id', 'title', 'date', 'time', 'endDate', 'type', 'createdAt', 'sharedAt'] }),
      Idea.findAll({ where, attributes: ['id', 'text', 'category', 'createdAt', 'sharedAt'] }),
      MemoryComment.findAll({
        where: { writtenBy: partner.id, createdAt: isNew },
        attributes: ['id', 'memoryId', 'text', 'createdAt'],
        include: [{ model: Memory, where: { spaceId: space.id }, attributes: ['title'] }], // Not one in the trash
      }),
    ]);
    const items = [
      ...memories.map((m) => ({ kind: 'memory', id: m.id, title: m.title, date: m.date, at: cameAt(m) })),
      ...events.map((e) => ({
        ...{ kind: 'event', id: e.id, title: e.title, type: e.type, at: cameAt(e) },
        ...{ date: e.date, time: e.time, endDate: e.endDate },
      })),
      ...ideas.map((i) => ({ kind: 'idea', id: i.id, title: i.text, category: i.category, at: cameAt(i) })),
      ...comments.map((c) => ({
        ...{ kind: 'comment', id: c.id, memoryId: c.memoryId, title: c.text, memoryTitle: c.Memory.title },
        at: c.createdAt,
      })),
    ].sort(newest);
    return { partnerName: partner.name, since, count: items.length, items: items.slice(0, MAX_ITEMS) };
  },

  async markSeen(space, userId) {
    await SpaceMember.update({ seenAt: new Date() }, { where: { spaceId: space.id, userId } });
  },

  /**
   * `user` added `what` ({ kind, id, title, count }, see NOTICES) to a couple journal: the partner's browsers that asked
   * for it hear of it, now or, soon after another notice, together with the rest. Never fails the request it follows.
   */
  async tell(space, user, what) {
    try {
      const partner = await partnerOf(space, user.id);
      if (!partner) return;
      if (Date.now() - (lastTold.get(partner.id) ?? 0) < QUIET_MS) keepForLater(space, partner, user, what);
      else await sendAndRest(partner, user, what);
    } catch (err) {
      console.error(`The partner wasn't told of something new: ${err.message}`);
    }
  },

  /** `user` commented on a memory: news when it's of the couple journal the user is in. */
  async tellOfComment(user, commentId) {
    const comment = await MemoryComment.findByPk(commentId, {
      include: [
        { model: Memory, attributes: ['id', 'title'], include: [{ model: Space, attributes: ['id', 'type'] }] },
      ],
    });
    const memory = comment?.Memory;
    if (memory?.Space?.type !== 'couple') return;
    if (!(await SpaceMember.count({ where: { spaceId: memory.Space.id, userId: user.id } }))) return;
    await this.tell(memory.Space, user, { kind: 'comment', id: memory.id, title: memory.title });
  },

  /** For tests: each starts with no quiet time. */
  forgetQuiet() {
    lastTold.clear();
    for (const { timer } of waiting.values()) clearTimeout(timer);
    waiting.clear();
  },
};
