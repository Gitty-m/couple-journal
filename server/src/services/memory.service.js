import { Op } from 'sequelize';
import { Memory, MemoryMedia, MemoryVersion, Photo, sequelize, User } from '../models/index.js';
import { VERSIONED_FIELDS } from '../models/MemoryVersion.js';
import { PHOTO_ORDER } from '../models/Photo.js';
import { AppError } from '../utils/AppError.js';
import { activityService } from './activity.service.js';
import { audienceService } from './audience.service.js';
import { createSpaceScopedCrudService } from './spaceScopedCrud.service.js';
import { engagementService } from './engagement.service.js';
import { eventService } from './event.service.js';
import { mediaService } from './media.service.js';
import { photoService } from './photo.service.js';
import { spaceService } from './space.service.js';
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
    {
      model: MemoryMedia,
      as: 'media',
      attributes: ['id', 'spaceId', 'kind', 'mime', 'position'],
      separate: true, // its own query: next to the photos it would multiply the rows
      order: [['position', 'ASC']],
    },
  ],
  notFoundMessage: 'החוויה לא נמצאה',
  // Its likes and comments go with the row; photos have files, and tags aren't tied to it in the database.
  beforePurge: async (memory) => {
    await photoService.removeForMemory(memory.id);
    await mediaService.removeForMemory(memory.id);
    await tagService.removeForSubjects('memory', [memory.id]);
  },
});

/** The memories as JSON, with how many likes and comments each has, and whether `userId` saved it. */
async function withCounts(memories, userId) {
  const ids = memories.map((m) => m.id);
  const [{ likes, comments }, saved] = await Promise.all([
    // As the journal's members see them: with what they wrote only to each other
    engagementService.countsFor(ids, {
      ...audienceService.anonymous(),
      spaceIds: new Set(memories.map((m) => m.spaceId)),
    }),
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
async function findSaved(userId, clientKey, space, transaction) {
  if (!clientKey) return null;
  const memory = await Memory.findOne({ where: { createdBy: userId, clientKey }, paranoid: false, transaction });
  if (memory?.deletedAt) throw AppError.notFound('החוויה כבר נשמרה, והועברה לסל המחזור');
  // Saved in another journal (it moved since, or the couple's journal ended): it isn't changed from here.
  if (memory && memory.spaceId !== space.id) throw AppError.conflict('החוויה הזו כבר נשמרה ביומן אחר');
  return memory;
}

/** Saves what a memory says now over what was saved with the same key, unless someone has edited it since. */
async function saveAgain(memory, { photoIds, mediaIds, ...data }, userId, transaction) {
  const photos = await Photo.findAll({ where: { memoryId: memory.id }, order: PHOTO_ORDER, transaction });
  const media = await MemoryMedia.findAll({
    where: { memoryId: memory.id },
    order: [['position', 'ASC']],
    transaction,
  });
  const isSame =
    Object.entries(data).every(([key, value]) => (memory[key] ?? null) === (value ?? null)) &&
    photos.map((photo) => photo.id).join() === photoIds.join() &&
    media.map((row) => row.id).join() === mediaIds.join();
  if (isSame) return { saved: memory };
  const row = await crud.findToEdit({ id: memory.spaceId }, memory.id, 1, { transaction });
  const removed = await photoService.setForMemory(row, photoIds, userId, transaction);
  const removedMedia = await mediaService.setForMemory(row, mediaIds, userId, transaction);
  return { saved: await row.set(data).save({ transaction }), removed, removedMedia };
}

/**
 * Memories carry their photos: they wait with it in the trash and are deleted with it for good,
 * and sharing it moves them along.
 * The journal also shows how shared memories are doing (likes and comments).
 */
/** How long what a memory said before an edit stays, so the edit can be undone. */
export const VERSION_DAYS = 30;
const versionCutoff = () => new Date(Date.now() - VERSION_DAYS * 24 * 60 * 60 * 1000);

/** Before an edit changes what `row` says, keeps what it said. An edit of its photos alone keeps nothing. */
async function keepVersion(row, data, userId, transaction) {
  const changes = VERSIONED_FIELDS.some((field) => field in data && (data[field] ?? null) !== (row[field] ?? null));
  if (!changes) return;
  const before = Object.fromEntries(VERSIONED_FIELDS.map((field) => [field, row[field]]));
  await MemoryVersion.create(
    { ...before, memoryId: row.id, spaceId: row.spaceId, replacedBy: userId, replacedAt: new Date() },
    { transaction },
  );
}

/** The versions of a memory that still can be brought back, out of the journals `userId` is a member of. */
const shownVersions = async (memory, userId, transaction) => ({
  memoryId: memory.id,
  spaceId: { [Op.in]: await spaceService.activeIdsOf(userId, { transaction }) },
  replacedAt: { [Op.gte]: versionCutoff() },
});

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
  async create(space, userId, { photoIds = [], mediaIds = [], ...data }) {
    const {
      saved,
      removed = [],
      removedMedia = [],
    } = await sequelize.transaction(async (transaction) => {
      const earlier = await findSaved(userId, data.clientKey, space, transaction);
      if (earlier) return saveAgain(earlier, { ...data, photoIds, mediaIds }, userId, transaction);
      if (data.eventId) await eventService.checkLinkable(userId, data.eventId, { transaction });
      const memory = await Memory.create({ ...data, spaceId: space.id, createdBy: userId }, { transaction });
      await photoService.setForMemory(memory, photoIds, userId, transaction);
      await mediaService.setForMemory(memory, mediaIds, userId, transaction);
      return { saved: memory };
    });
    await photoService.removeFiles(removed);
    await mediaService.removeFiles(removedMedia);
    return saved;
  },

  /**
   * With `photoIds`, its photos become exactly these, in this order: the others go to the trash. `revision`: the version
   * that was edited (findToEdit).
   */
  async update(space, id, { photoIds, mediaIds, revision, ...data }, userId) {
    let removed = [];
    let removedMedia = [];
    const memory = await sequelize.transaction(async (transaction) => {
      const row = await crud.findToEdit(space, id, revision, { transaction });
      await keepVersion(row, data, userId, transaction);
      if (photoIds) removed = await photoService.setForMemory(row, photoIds, userId, transaction);
      if (mediaIds) removedMedia = await mediaService.setForMemory(row, mediaIds, userId, transaction);
      // Not row.update(data): it would leave out the revision, which findToEdit changed
      return row.set(data).save({ transaction });
    });
    await photoService.removeFiles(removed);
    await mediaService.removeFiles(removedMedia);
    return memory;
  },

  /**
   * What the memory said before each edit of its words in the last VERSION_DAYS days, newest first, each with who
   * changed it (a name only while that account is a member of this journal). What it said in the writer's own journal,
   * before it was shared, is for the writer alone (`onlyMe`).
   */
  async versions(space, id, userId) {
    const memory = await crud.find(space, id);
    const [versions, members] = await Promise.all([
      MemoryVersion.findAll({
        where: await shownVersions(memory, userId),
        order: [['replacedAt', 'DESC']],
      }),
      User.findAll({
        include: { association: 'spaces', where: { id: space.id }, attributes: [] },
        attributes: ['id', 'name'],
      }),
    ]);
    const nameOf = new Map(members.map((m) => [m.id, m.name || null]));
    return versions.map((version) => ({
      id: version.id,
      ...Object.fromEntries(VERSIONED_FIELDS.map((field) => [field, version[field]])),
      replacedAt: version.replacedAt,
      onlyMe: version.spaceId !== memory.spaceId,
      replacedByMe: version.replacedBy === userId,
      replacedByName: nameOf.get(version.replacedBy) ?? null,
    }));
  },

  /** Brings an earlier version back, as an edit of its own: what it replaces is kept too, so this can be undone. */
  async restoreVersion(space, id, versionId, userId) {
    return sequelize.transaction(async (transaction) => {
      const memory = await crud.find(space, id, { transaction });
      const version = await MemoryVersion.findOne({
        where: { id: versionId, ...(await shownVersions(memory, userId, transaction)) },
        transaction,
      });
      if (!version) throw AppError.notFound('הגרסה הזו כבר לא נשמרת');
      const data = Object.fromEntries(VERSIONED_FIELDS.map((field) => [field, version[field]]));
      await keepVersion(memory, data, userId, transaction);
      memory.revision += 1;
      return memory.set(data).save({ transaction });
    });
  },

  /** Versions older than VERSION_DAYS go. */
  async removeOldVersions() {
    await MemoryVersion.destroy({ where: { replacedAt: { [Op.lt]: versionCutoff() } } });
  },

  /** To the trash. Stories sharing it are deleted: their 24 hours would be over before most restores. */
  async remove(space, id, userId) {
    await crud.remove(space, id, userId);
    await storyService.removeForMemory(id);
  },

  /** Early, only its writer, and only while every photo in it is theirs too (see crud.purge). */
  async purge(space, id, userId) {
    // Not found in this journal comes first: what's in another one is never even hinted at
    const inTrash = await Memory.findOne({ where: { id, spaceId: space.id }, paranoid: false, attributes: ['id'] });
    if (!inTrash) throw AppError.notFound('החוויה לא נמצאה');
    await photoService.assertOnlyOwnPhotos(id, userId, PARTNER_PHOTOS_STAY);
    await crud.purge(space, id, userId);
  },

  async move(userId, space, id, targetSpaceId) {
    // Out of the couple journal, the partner's photos would go with it.
    await crud.find(space, id); // not found in this journal comes first
    if (space.type === 'couple') await photoService.assertOnlyOwnPhotos(id, userId, PARTNER_PHOTOS_STAY);
    const memory = await crud.move(userId, space, id, targetSpaceId);
    const isShared = space.type === 'personal' && memory.spaceId !== space.id;
    // Its photos and recordings go along. Those taken out of it before it was shared stay in its writer's own trash:
    // sharing shows the partner the memory as it is, never what was removed from it first.
    const moved = isShared
      ? { memoryId: memory.id }
      : { [Op.or]: [{ memoryId: memory.id }, { removedFromMemoryId: memory.id }] };
    await Photo.update({ spaceId: memory.spaceId }, { where: moved });
    await MemoryMedia.update({ spaceId: memory.spaceId }, { where: moved });
    if (isShared) await activityService.shared(userId, memory.id);
    return memory;
  },
};
