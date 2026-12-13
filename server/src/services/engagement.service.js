import { Op } from 'sequelize';
import { CommentLike, Memory, MemoryComment, MemoryLike, Profile } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { countBy } from '../utils/countBy.js';
import { audienceService } from './audience.service.js';
import { notificationService } from './notification.service.js';
import { PROFILE_INCLUDE, profileService } from './profile.service.js';

const COMMENTS_LIMIT = 500;
const NO_LIKES = { counts: new Map(), mine: new Set() };

/** The memory, if the viewer may see it (and so like or comment on it), with its space's profile. */
async function visibleMemory(viewer, memoryId) {
  const memory = await Memory.findByPk(memoryId);
  const owner = memory && (await profileService.forSpace(memory.spaceId));
  if (!memory || !audienceService.canSeeMemory(viewer, memory, owner)) throw AppError.notFound('החוויה לא נמצאה');
  return { memory, owner };
}

/** A comment the viewer may see: on a memory they may see, and not by a profile blocked either way. */
async function visibleComment(viewer, commentId) {
  const comment = await MemoryComment.findByPk(commentId);
  if (!comment || audienceService.isBlocked(viewer, comment.profileId)) throw AppError.notFound('התגובה לא נמצאה');
  await visibleMemory(viewer, comment.memoryId);
  return comment;
}

/** Like counts for comments, and which of them the profile liked. */
async function commentLikes(commentIds, profileId) {
  const [counts, mine] = await Promise.all([
    countBy(CommentLike, 'commentId', commentIds),
    profileId && commentIds.length
      ? CommentLike.findAll({ where: { profileId, commentId: { [Op.in]: commentIds } }, attributes: ['commentId'] })
      : [],
  ]);
  return { counts, mine: new Set(mine.map((l) => l.commentId)) };
}

// The memory's owners moderate its comments; authors can delete their own.
const canDelete = (viewer, memory, author) =>
  audienceService.isMember(viewer, memory.spaceId) || audienceService.isMember(viewer, author.spaceId);

function toCommentDto(comment, viewer, memory, likes) {
  return {
    id: comment.id,
    parentId: comment.parentId,
    text: comment.text,
    createdAt: comment.createdAt,
    author: profileService.toMini(comment.author),
    likeCount: likes.counts.get(comment.id) ?? 0,
    likedByMe: likes.mine.has(comment.id),
    canDelete: canDelete(viewer, memory, comment.author),
  };
}

/** Likes and comments on memories, and on comments, made by the acting profile. */
export const engagementService = {
  async like(viewer, memoryId) {
    const me = audienceService.actingProfile(viewer);
    const { memory, owner } = await visibleMemory(viewer, memoryId);
    const [, created] = await MemoryLike.findOrCreate({ where: { profileId: me.id, memoryId: memory.id } });
    if (created && owner) {
      await notificationService.notify({
        recipientProfileId: owner.id,
        actorProfileId: me.id,
        type: 'like',
        memoryId: memory.id,
      });
    }
  },

  async unlike(viewer, memoryId) {
    const me = audienceService.actingProfile(viewer);
    await MemoryLike.destroy({ where: { profileId: me.id, memoryId } });
  },

  /** A memory's comments, oldest first, each with its replies (one level deep, oldest first) and likes. */
  async comments(viewer, memoryId) {
    const { memory } = await visibleMemory(viewer, memoryId);
    const rows = await MemoryComment.findAll({
      where: { memoryId: memory.id, profileId: audienceService.notBlocked(viewer) },
      include: { model: Profile, as: 'author', include: PROFILE_INCLUDE },
      order: [['createdAt', 'ASC']],
      limit: COMMENTS_LIMIT,
    });
    const likes = await commentLikes(
      rows.map((c) => c.id),
      viewer.profile?.id,
    );
    const threads = new Map(
      rows.filter((c) => !c.parentId).map((c) => [c.id, { ...toCommentDto(c, viewer, memory, likes), replies: [] }]),
    );
    // A reply to a comment the viewer can't see stays hidden with it.
    for (const c of rows) {
      if (c.parentId) threads.get(c.parentId)?.replies.push(toCommentDto(c, viewer, memory, likes));
    }
    return [...threads.values()];
  },

  /** Adds a comment, or with `parentId` a reply. A reply to a reply joins the same thread. */
  async addComment(viewer, { memoryId, text, parentId }) {
    const me = audienceService.actingProfile(viewer);
    const { memory, owner } = await visibleMemory(viewer, memoryId);
    const repliedTo = parentId ? await MemoryComment.findOne({ where: { id: parentId, memoryId: memory.id } }) : null;
    if (parentId && (!repliedTo || audienceService.isBlocked(viewer, repliedTo.profileId))) {
      throw AppError.notFound('התגובה לא נמצאה');
    }
    const comment = await MemoryComment.create({
      memoryId: memory.id,
      profileId: me.id,
      parentId: repliedTo ? (repliedTo.parentId ?? repliedTo.id) : null,
      text,
    });

    const about = { actorProfileId: me.id, memoryId: memory.id, commentId: comment.id, text };
    if (repliedTo)
      await notificationService.notify({ ...about, recipientProfileId: repliedTo.profileId, type: 'reply' });
    // The memory's profile hears about every comment, unless the reply already told it.
    if (owner && owner.id !== repliedTo?.profileId) {
      await notificationService.notify({ ...about, recipientProfileId: owner.id, type: 'comment' });
    }

    comment.author = me;
    const dto = toCommentDto(comment, viewer, memory, NO_LIKES);
    return comment.parentId ? dto : { ...dto, replies: [] };
  },

  /** Deletes a comment; its replies, likes and notifications go with it (the database cascades). */
  async deleteComment(viewer, commentId) {
    const comment = await MemoryComment.findByPk(commentId, {
      include: [
        { model: Profile, as: 'author', include: PROFILE_INCLUDE },
        { model: Memory, attributes: ['id', 'spaceId'] },
      ],
    });
    // No Memory: it's in the trash.
    if (!comment?.Memory || !canDelete(viewer, comment.Memory, comment.author))
      throw AppError.notFound('התגובה לא נמצאה');
    await comment.destroy();
  },

  async likeComment(viewer, commentId) {
    const me = audienceService.actingProfile(viewer);
    const comment = await visibleComment(viewer, commentId);
    const [, created] = await CommentLike.findOrCreate({ where: { profileId: me.id, commentId: comment.id } });
    if (created) {
      await notificationService.notify({
        recipientProfileId: comment.profileId,
        actorProfileId: me.id,
        type: 'comment_like',
        memoryId: comment.memoryId,
        commentId: comment.id,
        text: comment.text,
      });
    }
  },

  async unlikeComment(viewer, commentId) {
    const me = audienceService.actingProfile(viewer);
    await CommentLike.destroy({ where: { profileId: me.id, commentId } });
  },

  /** Like and comment counts for memories (replies count as comments), and which ones the profile liked. */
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
