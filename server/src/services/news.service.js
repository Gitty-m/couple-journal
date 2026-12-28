import { Op } from 'sequelize';
import { Event, Idea, Memory, MemoryComment, Space, SpaceMember, User } from '../models/index.js';
import { pushService } from './push.service.js';

/** How many of the partner's additions are listed; the count says how many there are in all. */
const MAX_ITEMS = 8;
/** One notice at most in this time for each partner, however much the other adds (an import adds many at once). */
const QUIET_MS = 10 * 60 * 1000;
const lastTold = new Map();
/** What came in the quiet time, by partner: told in one notice when it ends. { items: [{ kind, id, at }], timer, end } */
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

/** What a notice on the phone says of one thing, and where it leads. A comment's own words stay in the journal. */
const NOTICES = {
  memory: ({ who, title }) => `${who}: חוויה חדשה, ${title}`,
  event: ({ who, title }) => `${who}: אירוע חדש, ${title}`,
  idea: ({ who, title }) => `${who}: רעיון חדש, ${title}`,
  comment: ({ who, title }) => `${who}: תגובה על ${title}`,
  answer: ({ who }) => `${who}: תשובה לשאלת היום. היא נפתחת אחרי שיש תשובה גם ממך`,
  answered: ({ who }) => `${who}: יש תשובה לשאלת היום, ועכשיו שתי התשובות פתוחות`,
};
const urlOf = ({ kind, id }) =>
  ({ memory: `/memories/${id}`, comment: `/memories/${id}`, event: '/events', idea: '/ideas' })[kind] ?? '/';

function noticeOf(items, who) {
  if (items.length === 1) return { body: NOTICES[items[0].kind]({ ...items[0], who }), url: urlOf(items[0]) };
  if (items.every(({ kind }) => kind === 'memory'))
    return { body: `${who}: ${items.length} חוויות חדשות ביומן`, url: '/memories' };
  return { body: `${who}: ${items.length} דברים חדשים ביומן`, url: '/' };
}

/** How to find what a notice is of, as it is now: { id, title }. What is in the trash isn't found. */
const FIND = {
  memory: (where) => Memory.findAll({ where, attributes: ['id', 'title'] }),
  event: (where) => Event.findAll({ where, attributes: ['id', 'title'] }),
  idea: async (where) => {
    const ideas = await Idea.findAll({ where, attributes: ['id', 'text'] });
    return ideas.map(({ id, text }) => ({ id, title: text }));
  },
  async comment({ id, spaceId }) {
    const include = [{ model: Memory, where: { spaceId }, attributes: ['id', 'title'] }];
    const comments = await MemoryComment.findAll({ where: { id }, attributes: ['id'], include });
    return comments.map((comment) => ({ id: comment.id, title: comment.Memory.title, memoryId: comment.Memory.id }));
  },
};

/** Of `items` ({ kind, id }), those still in the couple journal, once each: what was deleted or taken back isn't told. */
async function stillThere(space, items) {
  const found = new Map();
  for (const [kind, find] of Object.entries(FIND)) {
    const ids = items.filter((item) => item.kind === kind).map((item) => item.id);
    if (!ids.length) continue;
    for (const { id, title, memoryId } of await find({ id: ids, spaceId: space.id }))
      found.set(`${kind}:${id}`, { kind, id: memoryId ?? id, title });
  }
  const answers = items.filter(({ kind }) => !FIND[kind]);
  return [...found.values(), ...answers];
}

/** Sends one notice of `items` to the partner. Answers whether it got to any of their browsers. */
async function send(partner, user, items) {
  const message = { title: 'יומן זוגי', ...noticeOf(items, user.name || 'מהיומן הזוגי') };
  const { delivered } = await pushService.sendTo(
    partner.id,
    { ...message, tag: 'partner-news' },
    { onlyPartnerNews: true },
  );
  return delivered > 0;
}

/**
 * Sends what is still there now, and starts the quiet time. A notice that got nowhere (the push service was down, nobody
 * asked for notices) leaves no quiet time behind it, so the next one goes out.
 */
async function sendAndRest(space, partner, user, items) {
  const now = Date.now();
  lastTold.set(partner.id, now);
  let arrived = false;
  try {
    const left = await stillThere(space, items);
    arrived = left.length > 0 && (await send(partner, user, left));
  } finally {
    if (!arrived && lastTold.get(partner.id) === now) lastTold.delete(partner.id);
  }
}

/** The quiet time ended: what came in it, without what the partner saw meanwhile. */
async function tellWaiting(space, partner, user) {
  const { items } = waiting.get(partner.id);
  waiting.delete(partner.id);
  const members = await SpaceMember.findAll({ where: { spaceId: space.id, userId: [partner.id, user.id] } });
  if (members.length < 2) return; // Not together any more
  const { seenAt } = members.find((member) => member.userId === partner.id);
  const unseen = items.filter((item) => !seenAt || item.at > seenAt);
  if (unseen.length) await sendAndRest(space, partner, user, unseen);
}

function keepForLater(space, partner, user, items) {
  const kept = waiting.get(partner.id);
  if (kept) {
    kept.items.push(...items);
    return;
  }
  const rest = lastTold.get(partner.id) + QUIET_MS - Date.now();
  const end = () => tellWaiting(space, partner, user);
  const timer = setTimeout(() => {
    end().catch((err) => console.error(`A waiting notice wasn't sent: ${err.message}`));
  }, rest);
  timer.unref(); // It doesn't keep a server that is closing
  waiting.set(partner.id, { items: [...items], timer, end });
}

/**
 * "What's new from the partner": what the partner added to the couple journal, brought there from their own or wrote in a
 * comment since this member last looked, and a notice on the phone when they add something (for browsers that asked:
 * push_subscriptions.partner_news).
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

  /** `until`: the newest thing that was shown (`at`). What came after it, while they looked, is still news. */
  async markSeen(space, userId, until) {
    const now = new Date();
    const seenAt = until && until < now ? until : now;
    await SpaceMember.update({ seenAt }, { where: { spaceId: space.id, userId } });
  },

  /**
   * `user` added something ({ kind, ids }, see NOTICES; answers have no ids) to a couple journal: the partner's browsers that asked
   * for it hear of it, now or, soon after another notice, together with the rest. Never fails the request it follows.
   */
  async tell(space, user, { kind, ids = [null] }) {
    try {
      const partner = await partnerOf(space, user.id);
      if (!partner) return;
      const items = ids.map((id) => ({ kind, id, at: new Date() }));
      if (Date.now() - (lastTold.get(partner.id) ?? 0) < QUIET_MS) keepForLater(space, partner, user, items);
      else await sendAndRest(space, partner, user, items);
    } catch (err) {
      console.error(`The partner wasn't told of something new: ${err.message}`);
    }
  },

  /** `user` commented on a memory: news when it's of the couple journal the user is in. */
  async tellOfComment(user, commentId) {
    const comment = await MemoryComment.findByPk(commentId, {
      include: [{ model: Memory, attributes: ['id'], include: [{ model: Space, attributes: ['id', 'type'] }] }],
    });
    const memory = comment?.Memory;
    if (memory?.Space?.type !== 'couple') return;
    if (!(await SpaceMember.count({ where: { spaceId: memory.Space.id, userId: user.id } }))) return;
    await this.tell(memory.Space, user, { kind: 'comment', ids: [comment.id] });
  },

  /** For tests: the partner's quiet time ends now. */
  async endQuiet(partnerId) {
    const { timer, end } = waiting.get(partnerId);
    clearTimeout(timer);
    await end();
  },

  /** For tests: each starts with no quiet time. */
  forgetQuiet() {
    lastTold.clear();
    for (const { timer } of waiting.values()) clearTimeout(timer);
    waiting.clear();
  },
};
