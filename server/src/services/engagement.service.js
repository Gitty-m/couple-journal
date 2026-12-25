import { Op } from 'sequelize';
import { CommentLike, Memory, MemoryComment, MemoryLike, Profile, SpaceMember, User } from '../models/index.js';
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

/** Comments the viewer may see: not by a profile blocked either way, and not hidden. */
const shownComments = (viewer) => ({
  id: audienceService.notHidden(viewer, 'memory_comments'),
  profileId: audienceService.notBlocked(viewer),
});
const AUTHOR_INCLUDE = { model: Profile, as: 'author', include: PROFILE_INCLUDE };
const WRITER_INCLUDE = { model: User, as: 'writer', attributes: ['id', 'name'] };

/** One of them, on a memory the viewer may see. */
async function visibleComment(viewer, commentId, where = {}) {
  const comment = await MemoryComment.findOne({
    where: { [Op.and]: [{ id: commentId }, where, shownComments(viewer)] },
    include: AUTHOR_INCLUDE,
  });
  if (!comment) throw AppError.notFound('התגובה לא נמצאה');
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

/**
 * The viewer's partners in the memory's journal (its other members), when the viewer is one of them: comments they
 * wrote are their own words, which the viewer neither deletes nor reports.
 */
async function journalMates(viewer, memory) {
  if (!audienceService.isMember(viewer, memory.spaceId)) return new Set();
  const rows = await SpaceMember.findAll({ where: { spaceId: memory.spaceId }, attributes: ['userId'] });
  return new Set(rows.map((row) => row.userId).filter((id) => id !== viewer.userId));
}

/** Whether a partner of the viewer wrote it: from their shared profile, or from their own on the shared memory. */
const byPartner = (viewer, comment, mates) =>
  Boolean(comment.writtenBy) &&
  comment.writtenBy !== viewer.userId &&
  (audienceService.isMember(viewer, comment.author.spaceId) || mates.has(comment.writtenBy));

// The memory's owners moderate its comments; authors can delete their own. A partner's words are theirs alone to delete.
const canDelete = (viewer, memory, comment, mates) =>
  !byPartner(viewer, comment, mates) &&
  (audienceService.isMember(viewer, memory.spaceId) || audienceService.isMember(viewer, comment.author.spaceId));

function toCommentDto(comment, viewer, memory, likes, mates) {
  const partner = byPartner(viewer, comment, mates);
  return {
    id: comment.id,
    parentId: comment.parentId,
    text: comment.text,
    createdAt: comment.createdAt,
    author: profileService.toMini(comment.author),
    likeCount: likes.counts.get(comment.id) ?? 0,
    likedByMe: likes.mine.has(comment.id),
    canDelete: canDelete(viewer, memory, comment, mates),
    isMine: audienceService.isMember(viewer, comment.author.spaceId),
    // Written by the viewer's partner, from either profile: not someone to report
    byPartner: partner,
    // Between the members of the journal it came from (a couple's two), the one who wrote it: their name (null when
    // they gave none) and whether it was the viewer. Never to anyone else.
    writer:
      (audienceService.isMember(viewer, comment.author.spaceId) || partner) && comment.writtenBy
        ? { name: comment.writer?.name ?? null, isMe: comment.writtenBy === viewer.userId }
        : null,
    // Only the journal's members see it (whoever isn't one never gets it), also when others see the memory.
    onlyUs: Boolean(comment.onlySpaceId),
    // Hidden after a report: only its author's members still get it.
    hidden: Boolean(comment.hiddenAt),
  };
}

/** Likes and comments on memories, and on comments, made by the acting profile. */
export const engagementService = {
  visibleMemory,
  visibleComment,

  async like(viewer, memoryId) {
    const me = audienceService.actingProfile(viewer);
    const { memory, owner } = await visibleMemory(viewer, memoryId);
    const [, created] = await MemoryLike.findOrCreate({
      where: { profileId: me.id, memoryId: memory.id },
      defaults: { userId: viewer.userId },
    });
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
      where: { memoryId: memory.id, ...shownComments(viewer) },
      include: [AUTHOR_INCLUDE, WRITER_INCLUDE],
      order: [['createdAt', 'ASC']],
      limit: COMMENTS_LIMIT,
    });
    const likes = await commentLikes(
      rows.map((c) => c.id),
      viewer.profile?.id,
    );
    const mates = await journalMates(viewer, memory);
    const threads = new Map(
      rows
        .filter((c) => !c.parentId)
        .map((c) => [c.id, { ...toCommentDto(c, viewer, memory, likes, mates), replies: [] }]),
    );
    // A reply to a comment the viewer can't see stays hidden with it.
    for (const c of rows) {
      if (c.parentId) threads.get(c.parentId)?.replies.push(toCommentDto(c, viewer, memory, likes, mates));
    }
    return [...threads.values()];
  },

  /** Adds a comment, or with `parentId` a reply. A reply to a reply joins the same thread. */
  async addComment(viewer, { memoryId, text, parentId }) {
    const me = audienceService.actingProfile(viewer);
    const { memory, owner } = await visibleMemory(viewer, memoryId);
    const repliedTo = parentId ? await visibleComment(viewer, parentId, { memoryId: memory.id }) : null;
    const comment = await MemoryComment.create({
      memoryId: memory.id,
      profileId: me.id,
      parentId: repliedTo ? (repliedTo.parentId ?? repliedTo.id) : null,
      text,
      writtenBy: viewer.userId ?? null,
      onlySpaceId: repliedTo?.onlySpaceId ?? (memory.visibility === 'private' ? memory.spaceId : null),
    });

    const about = { actorProfileId: me.id, memoryId: memory.id, commentId: comment.id, text };
    if (repliedTo)
      await notificationService.notify({ ...about, recipientProfileId: repliedTo.profileId, type: 'reply' });
    // The memory's profile hears about every comment, unless the reply already told it.
    if (owner && owner.id !== repliedTo?.profileId) {
      await notificationService.notify({ ...about, recipientProfileId: owner.id, type: 'comment' });
    }

    comment.author = me;
    comment.writer = viewer.userId ? await User.findByPk(viewer.userId, { attributes: ['id', 'name'] }) : null;
    const dto = toCommentDto(comment, viewer, memory, NO_LIKES, new Set());
    return comment.parentId ? dto : { ...dto, replies: [] };
  },

  /** Deletes a comment; its replies, likes and notifications go with it (the database cascades). */
  async deleteComment(viewer, commentId) {
    const comment = await MemoryComment.findByPk(commentId, {
      include: [AUTHOR_INCLUDE, { model: Memory, attributes: ['id', 'spaceId'] }],
    });
    // No Memory: it's in the trash.
    if (!comment?.Memory) throw AppError.notFound('התגובה לא נמצאה');
    const mates = await journalMates(viewer, comment.Memory);
    if (byPartner(viewer, comment, mates)) throw AppError.forbidden('רק מי שכתב/ה את התגובה יכול/ה למחוק אותה');
    if (!canDelete(viewer, comment.Memory, comment, mates)) throw AppError.notFound('התגובה לא נמצאה');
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

  /**
   * Like and comment counts for memories (replies count as comments, hidden ones don't), and which ones the viewer's
   * profile liked.
   */
  async countsFor(memoryIds, viewer) {
    const profileId = viewer.profile?.id;
    const [likes, comments, mine] = await Promise.all([
      countBy(MemoryLike, 'memoryId', memoryIds),
      countBy(MemoryComment, 'memoryId', memoryIds, { id: audienceService.notHidden(viewer, 'memory_comments') }),
      profileId && memoryIds.length
        ? MemoryLike.findAll({ where: { profileId, memoryId: { [Op.in]: memoryIds } }, attributes: ['memoryId'] })
        : [],
    ]);
    return { likes, comments, liked: new Set(mine.map((l) => l.memoryId)) };
  },
};
