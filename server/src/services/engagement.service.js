import { Op } from 'sequelize';
import { Memory, MemoryComment, MemoryLike, Profile } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { countBy } from '../utils/countBy.js';
import { audienceService } from './audience.service.js';
import { notificationService } from './notification.service.js';
import { PROFILE_INCLUDE, profileService } from './profile.service.js';

const COMMENTS_LIMIT = 200;

/** The memory, if the viewer may see it (and so like or comment on it), with its space's profile. */
async function visibleMemory(viewer, memoryId) {
  const memory = await Memory.findByPk(memoryId);
  const owner = memory && (await profileService.forSpace(memory.spaceId));
  if (!memory || !audienceService.canSeeMemory(viewer, memory, owner)) throw AppError.notFound('החוויה לא נמצאה');
  return { memory, owner };
}

function toCommentDto(comment, viewer, memory) {
  return {
    id: comment.id,
    text: comment.text,
    createdAt: comment.createdAt,
    author: profileService.toMini(comment.author),
    // The memory's owners moderate their comments; authors can delete their own.
    canDelete: audienceService.isMember(viewer, memory.spaceId) || audienceService.isMember(viewer, comment.author.spaceId),
  };
}

/** Likes and comments on memories, made by the acting profile. */
export const engagementService = {
  async like(viewer, memoryId) {
    const me = audienceService.actingProfile(viewer);
    const { memory, owner } = await visibleMemory(viewer, memoryId);
    const [, created] = await MemoryLike.findOrCreate({ where: { profileId: me.id, memoryId: memory.id } });
    if (created && owner) {
      await notificationService.notify({ recipientProfileId: owner.id, actorProfileId: me.id, type: 'like', memoryId: memory.id });
    }
  },

  async unlike(viewer, memoryId) {
    const me = audienceService.actingProfile(viewer);
    await MemoryLike.destroy({ where: { profileId: me.id, memoryId } });
  },

  async comments(viewer, memoryId) {
    const { memory } = await visibleMemory(viewer, memoryId);
    const comments = await MemoryComment.findAll({
      where: { memoryId: memory.id, profileId: audienceService.notBlocked(viewer) },
      include: { model: Profile, as: 'author', include: PROFILE_INCLUDE },
      order: [['createdAt', 'ASC']],
      limit: COMMENTS_LIMIT,
    });
    return comments.map((c) => toCommentDto(c, viewer, memory));
  },

  async addComment(viewer, { memoryId, text }) {
    const me = audienceService.actingProfile(viewer);
    const { memory, owner } = await visibleMemory(viewer, memoryId);
    const comment = await MemoryComment.create({ memoryId: memory.id, profileId: me.id, text });
    if (owner) {
      await notificationService.notify({
        recipientProfileId: owner.id,
        actorProfileId: me.id,
        type: 'comment',
        memoryId: memory.id,
        text,
      });
    }
    comment.author = me;
    return toCommentDto(comment, viewer, memory);
  },

  async deleteComment(viewer, commentId) {
    const comment = await MemoryComment.findByPk(commentId, {
      include: [{ model: Profile, as: 'author', include: PROFILE_INCLUDE }, { model: Memory, attributes: ['id', 'spaceId'] }],
    });
    if (!comment || !toCommentDto(comment, viewer, comment.Memory).canDelete) throw AppError.notFound('התגובה לא נמצאה');
    await comment.destroy();
  },

  /** Like and comment counts for memories, and which ones the profile liked. */
  async countsFor(memoryIds, profileId) {
    const [likes, comments, mine] = await Promise.all([
      countBy(MemoryLike, 'memoryId', memoryIds),
      countBy(MemoryComment, 'memoryId', memoryIds),
      profileId && memoryIds.length
        ? MemoryLike.findAll({ where: { profileId, memoryId: { [Op.in]: memoryIds } }, attributes: ['memoryId'] })
        : [],
    ]);
    return { likes, comments, liked: new Set(mine.map((l) => l.memoryId)) };
  },
};
