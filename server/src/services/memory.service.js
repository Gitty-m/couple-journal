import { Memory, Photo, sequelize } from '../models/index.js';
import { PHOTO_ORDER } from '../models/Photo.js';
import { audienceService } from './audience.service.js';
import { createSpaceScopedCrudService } from './spaceScopedCrud.service.js';
import { engagementService } from './engagement.service.js';
import { eventService } from './event.service.js';
import { photoService } from './photo.service.js';
import { storyService } from './story.service.js';
import { tagService } from './tag.service.js';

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

/** The memories as JSON, with how many likes and comments each has. */
async function withCounts(memories) {
  const { likes, comments } = await engagementService.countsFor(
    memories.map((m) => m.id),
    audienceService.anonymous(), // As others see them
  );
  return memories.map((m) => ({
    ...m.toJSON(),
    likeCount: likes.get(m.id) ?? 0,
    commentCount: comments.get(m.id) ?? 0,
  }));
}

/**
 * Memories carry their photos: they wait with it in the trash and are deleted with it for good,
 * and sharing it moves them along.
 * The journal also shows how shared memories are doing (likes and comments).
 */
export const memoryService = {
  ...crud,

  async list(space, userId, where) {
    return withCounts(await crud.list(space, userId, where));
  },

  /** One memory, and the ones before and after it in the journal's list (null at its ends). */
  async get(space, userId, id) {
    const [memory] = await withCounts([await crud.get(space, userId, id)]);
    const rows = await Memory.findAll({
      where: await crud.shownIn(space, userId),
      attributes: ['id'],
      order: ORDER,
      raw: true,
    });
    const index = rows.findIndex((row) => row.id === id);
    return { ...memory, previousId: rows[index - 1]?.id ?? null, nextId: rows[index + 1]?.id ?? null };
  },

  /** `photoIds`: photos uploaded for it, in order (see photoService.setForMemory). `eventId`: the event it tells about. */
  create(space, userId, { photoIds = [], ...data }) {
    return sequelize.transaction(async (transaction) => {
      if (data.eventId) await eventService.checkLinkable(userId, data.eventId, { transaction });
      const memory = await Memory.create({ ...data, spaceId: space.id, createdBy: userId }, { transaction });
      await photoService.setForMemory(memory, photoIds, userId, transaction);
      return memory;
    });
  },

  /**
   * With `photoIds`, its photos become exactly these, in this order: the others are deleted. `revision`: the version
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

  async move(userId, space, id, targetSpaceId) {
    const memory = await crud.move(userId, space, id, targetSpaceId);
    await Photo.update({ spaceId: memory.spaceId }, { where: { memoryId: memory.id } });
    return memory;
  },
};
