import { Op } from 'sequelize';
import { config } from '../config/index.js';
import { Memory, Notification, Profile, Story, Tag } from '../models/index.js';
import { audienceService } from './audience.service.js';
import { photoService } from './photo.service.js';
import { PROFILE_INCLUDE, profileService } from './profile.service.js';

const PAGE_SIZE = 30;
const EXCERPT_LENGTH = 120;
/** Repeating these (unlike and like again, unfollow and follow again) shouldn't notify twice. */
const ONCE_TYPES = new Set(['follow', 'like', 'comment_like']);

/**
 * The profile's notifications that it may still see: nothing from blocked profiles, in the trash or hidden, and
 * nothing about a part of the community that is switched off.
 */
const shownTo = (viewer, me) => ({
  recipientProfileId: me.id,
  actorProfileId: audienceService.notBlocked(viewer),
  memoryId: { [Op.and]: [audienceService.notInTrash(), audienceService.notHidden(viewer, 'memories')] },
  storyId: config.features.stories ? audienceService.notHidden(viewer, 'stories') : null,
  commentId: audienceService.notHidden(viewer, 'memory_comments'),
  ...(!config.features.tags && { type: { [Op.ne]: 'tag' } }),
});

export const notificationService = {
  /** Tells `recipientProfileId` that `actorProfileId` did something. Never notifies a profile about itself. */
  async notify({
    recipientProfileId,
    actorProfileId,
    type,
    memoryId = null,
    storyId = null,
    tagId = null,
    commentId = null,
    text = null,
  }) {
    if (recipientProfileId === actorProfileId) return;
    if (ONCE_TYPES.has(type)) {
      const already = await Notification.findOne({
        where: { recipientProfileId, actorProfileId, type, memoryId, commentId },
      });
      if (already) return;
    }
    await Notification.create({
      recipientProfileId,
      actorProfileId,
      type,
      memoryId,
      storyId,
      tagId,
      commentId,
      text: text ? text.slice(0, EXCERPT_LENGTH) : null,
    });
  },

  /**
   * Of these memories, the ones the viewer may still see (a notification or a tag keeps pointing at a memory that may
   * have turned private since), as a Map id → { id, title, coverPhotoId }.
   */
  async memoriesSeenBy(viewer, ids) {
    const memories = await Memory.findAll({
      where: { id: { [Op.in]: ids } },
      attributes: ['id', 'title', 'spaceId', 'visibility', 'hiddenAt'],
    });
    const owners = await profileService.forSpaces([...new Set(memories.map((m) => m.spaceId))]);
    const seen = memories.filter((m) => audienceService.canSeeMemory(viewer, m, owners.get(m.spaceId)));
    const covers = await photoService.coversFor(seen.map((m) => m.id));
    return new Map(seen.map((m) => [m.id, { id: m.id, title: m.title, coverPhotoId: covers.get(m.id) ?? null }]));
  },

  /** The acting profile's notifications, newest first. */
  async list(viewer, { before } = {}) {
    const me = audienceService.actingProfile(viewer);
    const rows = await Notification.findAll({
      where: {
        ...shownTo(viewer, me),
        ...(before && { createdAt: { [Op.lt]: new Date(before) } }),
      },
      include: [
        { model: Profile, as: 'actor', include: PROFILE_INCLUDE },
        { model: Memory, attributes: ['id'] },
        { model: Story, attributes: ['id', 'kind', 'expiresAt'] },
        { model: Tag, attributes: ['id', 'status'] },
      ],
      order: [['createdAt', 'DESC']],
      limit: PAGE_SIZE,
    });
    const memories = await this.memoriesSeenBy(
      viewer,
      rows.filter((n) => n.Memory).map((n) => n.Memory.id),
    );

    return {
      items: rows.map((n) => ({
        id: n.id,
        type: n.type,
        createdAt: n.createdAt,
        read: Boolean(n.readAt),
        text: n.text,
        actor: profileService.toMini(n.actor),
        memory: (n.Memory && memories.get(n.Memory.id)) ?? null,
        story: n.Story
          ? { id: n.Story.id, kind: n.Story.kind, active: new Date(n.Story.expiresAt) > new Date() }
          : null,
        tag: n.Tag ? { id: n.Tag.id, status: n.Tag.status } : null,
      })),
      nextBefore: rows.length === PAGE_SIZE ? rows.at(-1).createdAt.toISOString() : null,
    };
  },

  async unreadCount(viewer) {
    const me = audienceService.actingProfile(viewer);
    const count = await Notification.count({
      where: { ...shownTo(viewer, me), readAt: null },
    });
    return { count };
  },

  async markAllRead(viewer) {
    const me = audienceService.actingProfile(viewer);
    await Notification.update({ readAt: new Date() }, { where: { recipientProfileId: me.id, readAt: null } });
  },
};
