import { Op } from 'sequelize';
import { Memory, MemoryLike, Space, UserMemory } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { audienceService } from './audience.service.js';
import { engagementService } from './engagement.service.js';
import { photoService } from './photo.service.js';
import { profileService } from './profile.service.js';

const PAGE_SIZE = 30;

const marked = (userId, where, include) =>
  UserMemory.findAll({ where: { userId, ...where }, include, attributes: ['memoryId', 'at'] });

/** What each list is made of: { memoryId, at }, in any order. */
const LISTS = {
  viewed: (userId) => marked(userId, { kind: 'viewed' }),
  saved: (userId) => marked(userId, { kind: 'saved' }),
  async liked(userId) {
    const likes = await MemoryLike.findAll({ where: { userId }, attributes: ['memoryId', 'createdAt'] });
    return likes.map(({ memoryId, createdAt }) => ({ memoryId, at: createdAt }));
  },
  /** Only while it's still shared that way. */
  shared: (userId) =>
    marked(
      userId,
      {
        [Op.or]: [
          { kind: 'shared', '$Memory.Space.type$': 'couple' },
          { kind: 'published', '$Memory.visibility$': { [Op.ne]: 'private' } },
        ],
      },
      { model: Memory, attributes: [], required: true, include: { model: Space, attributes: [] } },
    ),
};

/** The list, last first, with each memory once. */
async function marksOf(userId, list) {
  const latest = new Map();
  for (const { memoryId, at } of await LISTS[list](userId)) if (!(latest.get(memoryId) > at)) latest.set(memoryId, at);
  return [...latest].map(([memoryId, at]) => ({ memoryId, at })).sort((a, b) => b.at - a.at);
}

/** Those of them the viewer can still see. What they can't isn't mentioned at all. */
async function stillSeen(viewer, marks) {
  const rows = await Memory.findAll({ where: { id: { [Op.in]: marks.map((mark) => mark.memoryId) } } });
  const memories = new Map(rows.map((memory) => [memory.id, memory]));
  const owners = await profileService.forSpaces([...new Set(rows.map((memory) => memory.spaceId))]);
  const covers = await photoService.coversFor([...memories.keys()]);
  return marks.flatMap(({ memoryId, at }) => {
    const memory = memories.get(memoryId);
    const owner = memory && owners.get(memory.spaceId);
    if (!memory || !audienceService.canSeeMemory(viewer, memory, owner)) return [];
    const isMine = audienceService.isMember(viewer, memory.spaceId);
    const { id, title, date, place, mood, spaceId } = memory;
    return {
      ...{ id, at, title, date, place, mood, coverPhotoId: covers.get(id) ?? null },
      spaceId: isMine ? spaceId : null,
      profile: isMine ? null : profileService.toMini(owner),
    };
  });
}

const note = (userId, kind, memoryId) => UserMemory.upsert({ userId, kind, memoryId, at: new Date() });

/**
 * "הפעילות שלי": what one user viewed, liked, shared and saved, across their journals and the community. It belongs to
 * the user and not to a journal, so a partner never finds a sign of it.
 */
export const activityService = {
  /** A page of one list. Seen as `viewer` sees now, whatever they could see then. */
  async list(viewer, list, { before }) {
    if (!Object.hasOwn(LISTS, list)) throw AppError.notFound('הרשימה לא נמצאה');
    const all = await marksOf(viewer.userId, list);
    const marks = before ? all.filter((mark) => mark.at < new Date(before)) : all;
    const items = [];
    let next = 0;
    for (; next < marks.length && items.length < PAGE_SIZE; next += PAGE_SIZE)
      items.push(...(await stillSeen(viewer, marks.slice(next, next + PAGE_SIZE))));
    return { items, nextBefore: next < marks.length ? marks[next - 1].at.toISOString() : null };
  },

  /** Its page was opened. Nothing is kept for those who switched it off. */
  async view(viewer, user, memoryId) {
    if (!user.keepViews) return;
    await engagementService.visibleMemory(viewer, memoryId);
    await note(user.id, 'viewed', memoryId);
  },

  async clearViews(userId) {
    await UserMemory.destroy({ where: { userId, kind: 'viewed' } });
  },

  async save(viewer, memoryId) {
    await engagementService.visibleMemory(viewer, memoryId);
    await note(viewer.userId, 'saved', memoryId);
  },

  /** Also of what they can't see anymore. */
  async unsave(userId, memoryId) {
    await UserMemory.destroy({ where: { userId, kind: 'saved', memoryId } });
  },

  /** Which of these memories the user saved. */
  async savedAmong(userId, memoryIds) {
    if (!userId || memoryIds.length === 0) return new Set();
    const rows = await marked(userId, { kind: 'saved', memoryId: { [Op.in]: memoryIds } });
    return new Set(rows.map((row) => row.memoryId));
  },

  /** The user brought it to the couple journal. */
  shared: (userId, memoryId) => note(userId, 'shared', memoryId),
  /** The user let others see it: by a link, or everyone. */
  published: (userId, memoryId) => note(userId, 'published', memoryId),
};
