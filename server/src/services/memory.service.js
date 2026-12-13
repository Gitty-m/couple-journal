import { Op } from 'sequelize';
import { Memory, Photo, sequelize, Story } from '../models/index.js';
import { PHOTO_ORDER } from '../models/Photo.js';
import { createSpaceScopedCrudService } from './spaceScopedCrud.service.js';
import { engagementService } from './engagement.service.js';
import { photoService } from './photo.service.js';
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
      // Where each photo was taken puts the memory on the home page's photo map (only members list memories).
      attributes: ['id', 'spaceId', 'width', 'height', 'takenAt', 'latitude', 'longitude'],
    },
  ],
  notFoundMessage: 'החוויה לא נמצאה',
});

/** The memories as JSON, with how many likes and comments each has. */
async function withCounts(memories) {
  const { likes, comments } = await engagementService.countsFor(
    memories.map((m) => m.id),
    null,
  );
  return memories.map((m) => ({
    ...m.toJSON(),
    likeCount: likes.get(m.id) ?? 0,
    commentCount: comments.get(m.id) ?? 0,
  }));
}

/**
 * Memories carry their photos: deleting a memory deletes its photos, and sharing it moves them along.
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

  /** `photoIds`: photos uploaded for it, in order (see photoService.setForMemory). */
  create(space, userId, { photoIds = [], ...data }) {
    return sequelize.transaction(async (transaction) => {
      const memory = await Memory.create({ ...data, spaceId: space.id, createdBy: userId }, { transaction });
      await photoService.setForMemory(memory, photoIds, userId, transaction);
      return memory;
    });
  },

  /** With `photoIds`, its photos become exactly these, in this order: the others are deleted. */
  async update(space, id, { photoIds, ...data }, userId) {
    let removed = [];
    const memory = await sequelize.transaction(async (transaction) => {
      const row = await crud.find(space, id, { transaction });
      if (photoIds) removed = await photoService.setForMemory(row, photoIds, userId, transaction);
      return row.update(data, { transaction });
    });
    await photoService.removeFiles(removed);
    return memory;
  },

  async remove(space, id) {
    const memory = await crud.find(space, id);
    await photoService.removeForMemory(memory.id);
    await tagService.removeForSubjects('memory', [memory.id]);
    // Stories sharing this memory go too (with their images; the database would only drop the rows).
    const stories = await Story.findAll({ where: { refMemoryId: memory.id }, attributes: ['id'] });
    await photoService.removeForStories(stories.map((s) => s.id));
    await tagService.removeForSubjects(
      'story',
      stories.map((s) => s.id),
    );
    await Story.destroy({ where: { id: { [Op.in]: stories.map((s) => s.id) } } });
    await memory.destroy();
  },

  async move(userId, space, id, targetSpaceId) {
    const memory = await crud.move(userId, space, id, targetSpaceId);
    await Photo.update({ spaceId: memory.spaceId }, { where: { memoryId: memory.id } });
    return memory;
  },
};
