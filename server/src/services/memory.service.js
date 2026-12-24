import { Op } from 'sequelize';
import { Memory, Photo, sequelize } from '../models/index.js';
import { PHOTO_ORDER } from '../models/Photo.js';
import { AppError } from '../utils/AppError.js';
import { activityService } from './activity.service.js';
import { audienceService } from './audience.service.js';
import { createSpaceScopedCrudService } from './spaceScopedCrud.service.js';
import { engagementService } from './engagement.service.js';
import { eventService } from './event.service.js';
import { photoService } from './photo.service.js';
import { storyService } from './story.service.js';
import { tagService } from './tag.service.js';

const PARTNER_PHOTOS_STAY =
  'בחוויה יש תמונות שבן/בת הזוג העלו, והן לא יוצאות מהיומן המשותף בלי הסכמה. אפשר להוציא את שלך מהחוויה';

// Newest first. Imported memories can share a date and a moment of creation, so the id settles it.
const ORDER = [
  ['date', 'DESC'],
  ['createdAt', 'DESC'],
  ['id', 'DESC'],
];

const crud = createSpaceScopedCrudService(Memory, {
  order: [...ORDER, ...PHOTO_ORDER.map((by) => [{ model: Photo, as: 'photos' }, ...by])],
  include: [
    {
      model: Photo,
      as: 'photos',
      // Where each photo was taken puts the memory on the globe (only members list memories).
      attributes: ['id', 'spaceId', 'width', 'height', 'takenAt', 'latitude', 'longitude'],
    },
  ],
  notFoundMessage: 'החוויה לא נמצאה',
  // Its likes and comments go with the row; photos have files, and tags aren't tied to it in the database.
  beforePurge: async (memory) => {
    await photoService.removeForMemory(memory.id);
    await tagService.removeForSubjects('memory', [memory.id]);
  },
});

/** The memories as JSON, with how many likes and comments each has, and whether `userId` saved it. */
async function withCounts(memories, userId) {
  const ids = memories.map((m) => m.id);
  const [{ likes, comments }, saved] = await Promise.all([
    engagementService.countsFor(ids, audienceService.anonymous()), // As others see them
    activityService.savedAmong(userId, ids),
  ]);
  return memories.map((m) => ({
    ...m.toJSON(),
    likeCount: likes.get(m.id) ?? 0,
    commentCount: comments.get(m.id) ?? 0,
    savedByMe: saved.has(m.id),
  }));
}

/** The memory `userId` already saved with this key. */
async function findSaved(userId, clientKey, transaction) {
  if (!clientKey) return null;
  const memory = await Memory.findOne({ where: { createdBy: userId, clientKey }, paranoid: false, transaction });
  if (memory?.deletedAt) throw AppError.notFound('החוויה כבר נשמרה, והועברה לסל המחזור');
  return memory;
}

/** Saves what a memory says now over what was saved with the same key, unless someone has edited it since. */
async function saveAgain(memory, { photoIds, ...data }, userId, transaction) {
  const photos = await Photo.findAll({ where: { memoryId: memory.id }, order: PHOTO_ORDER, transaction });
  const isSame =
    Object.entries(data).every(([key, value]) => (memory[key] ?? null) === (value ?? null)) &&
    photos.map((photo) => photo.id).join() === photoIds.join();
  if (isSame) return { saved: memory };
  const row = await crud.findToEdit({ id: memory.spaceId }, memory.id, 1, { transaction });
  const removed = await photoService.setForMemory(row, photoIds, userId, transaction);
  return { saved: await row.set(data).save({ transaction }), removed };
}

/**
 * Memories carry their photos: they wait with it in the trash and are deleted with it for good,
 * and sharing it moves them along.
 * The journal also shows how shared memories are doing (likes and comments).
 */
export const memoryService = {
  ...crud,

  async list(space, userId, where) {
    return withCounts(await crud.list(space, userId, where), userId);
  },

  /** One memory, and the ones before and after it in the journal's list (null at its ends). */
  async get(space, userId, id) {
    const [memory] = await withCounts([await crud.get(space, userId, id)], userId);
    const rows = await Memory.findAll({
      where: await crud.shownIn(space, userId),
      attributes: ['id'],
      order: ORDER,
      raw: true,
    });
    const index = rows.findIndex((row) => row.id === id);
    return { ...memory, previousId: rows[index - 1]?.id ?? null, nextId: rows[index + 1]?.id ?? null };
  },

  /**
   * `photoIds`: photos uploaded for it, in order (see photoService.setForMemory). `eventId`: the event it tells about.
   * `clientKey`: one the user already saved with, when the answer never came back, is the same memory, with what it says now.
   */
  async create(space, userId, { photoIds = [], ...data }) {
    const { saved, removed = [] } = await sequelize.transaction(async (transaction) => {
      const earlier = await findSaved(userId, data.clientKey, transaction);
      if (earlier) return saveAgain(earlier, { ...data, photoIds }, userId, transaction);
      if (data.eventId) await eventService.checkLinkable(userId, data.eventId, { transaction });
      const memory = await Memory.create({ ...data, spaceId: space.id, createdBy: userId }, { transaction });
      await photoService.setForMemory(memory, photoIds, userId, transaction);
      return { saved: memory };
    });
    await photoService.removeFiles(removed);
    return saved;
  },

  /**
   * With `photoIds`, its photos become exactly these, in this order: the others go to the trash. `revision`: the version
   * that was edited (findToEdit).
   */
  async update(space, id, { photoIds, revision, ...data }, userId) {
    let removed = [];
    const memory = await sequelize.transaction(async (transaction) => {
      const row = await crud.findToEdit(space, id, revision, { transaction });
      if (photoIds) removed = await photoService.setForMemory(row, photoIds, userId, transaction);
      // Not row.update(data): it would leave out the revision, which findToEdit changed
      return row.set(data).save({ transaction });
    });
    await photoService.removeFiles(removed);
    return memory;
  },

  /** To the trash. Stories sharing it are deleted: their 24 hours would be over before most restores. */
  async remove(space, id, userId) {
    await crud.remove(space, id, userId);
    await storyService.removeForMemory(id);
  },

  /** Early, only its writer, and only while every photo in it is theirs too (see crud.purge). */
  async purge(space, id, userId) {
    await photoService.assertOnlyOwnPhotos(id, userId, PARTNER_PHOTOS_STAY);
    await crud.purge(space, id, userId);
  },

  async move(userId, space, id, targetSpaceId) {
    // Out of the couple journal, the partner's photos would go with it.
    if (space.type === 'couple') await photoService.assertOnlyOwnPhotos(id, userId, PARTNER_PHOTOS_STAY);
    const memory = await crud.move(userId, space, id, targetSpaceId);
    // Its photos go along, and so do those taken out of it that wait in the trash.
    const photosOfIt = { [Op.or]: [{ memoryId: memory.id }, { removedFromMemoryId: memory.id }] };
    await Photo.update({ spaceId: memory.spaceId }, { where: photosOfIt });
    const isShared = space.type === 'personal' && memory.spaceId !== space.id;
    if (isShared) await activityService.shared(userId, memory.id);
    return memory;
  },
};
