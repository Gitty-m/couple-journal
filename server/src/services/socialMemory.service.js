import { Op } from 'sequelize';
import { Memory, Photo, Profile } from '../models/index.js';
import { PHOTO_ORDER } from '../models/Photo.js';
import { AppError } from '../utils/AppError.js';
import { assertWriter } from './spaceScopedCrud.service.js';
import { activityService } from './activity.service.js';
import { audienceService } from './audience.service.js';
import { engagementService } from './engagement.service.js';
import { followService } from './follow.service.js';
import { ACTIVE_PROFILE_INCLUDE, profileService } from './profile.service.js';
import { tagService } from './tag.service.js';

const PAGE_SIZE = 15;
const NOT_FOUND = 'החוויה לא נמצאה';

/** Public memories go to feeds in the order they were published. */
const publishedBefore = (before) => ({ [Op.ne]: null, ...(before && { [Op.lt]: new Date(before) }) });

async function photosFor(memoryIds) {
  const map = new Map();
  if (memoryIds.length === 0) return map;
  const photos = await Photo.findAll({
    where: { memoryId: { [Op.in]: memoryIds } },
    attributes: ['id', 'memoryId', 'width', 'height'],
    order: PHOTO_ORDER,
  });
  for (const p of photos) {
    if (!map.has(p.memoryId)) map.set(p.memoryId, []);
    map.get(p.memoryId).push({ id: p.id, width: p.width, height: p.height });
  }
  return map;
}

/** A page of public memories from these profiles (Map spaceId → profile), newest published first. */
async function pageFrom(viewer, owners, before) {
  const memories = await Memory.findAll({
    where: {
      id: audienceService.notHidden(viewer, 'memories'),
      spaceId: { [Op.in]: [...owners.keys()] },
      visibility: 'public',
      publishedAt: publishedBefore(before),
    },
    order: [['publishedAt', 'DESC']],
    limit: PAGE_SIZE,
  });
  return {
    items: await socialMemoryService.serialize(memories, viewer, owners),
    nextBefore: memories.length === PAGE_SIZE ? memories.at(-1).publishedAt.toISOString() : null,
  };
}

/** Memories as social posts: what they show depends on who's looking (see audience.service.js). */
export const socialMemoryService = {
  /** owners: Map spaceId → profile, when already loaded. */
  async serialize(memories, viewer, owners = null) {
    const ids = memories.map((m) => m.id);
    owners ??= await profileService.forSpaces([...new Set(memories.map((m) => m.spaceId))]);
    const [photos, counts, tags, saved] = await Promise.all([
      photosFor(ids),
      engagementService.countsFor(ids, viewer),
      tagService.forViewer(viewer, 'memory', ids, { spaceIds: memories.map((m) => m.spaceId) }),
      activityService.savedAmong(viewer.userId, ids),
    ]);

    return memories.map((m) => {
      const owner = owners.get(m.spaceId);
      const isMine = audienceService.isMember(viewer, m.spaceId);
      return {
        id: m.id,
        title: m.title,
        text: m.text,
        place: m.place,
        date: m.date,
        mood: m.mood,
        visibility: m.visibility,
        publishedAt: m.publishedAt,
        photos: photos.get(m.id) ?? [],
        profile: owner ? profileService.toMini(owner) : null,
        likeCount: counts.likes.get(m.id) ?? 0,
        commentCount: counts.comments.get(m.id) ?? 0,
        likedByMe: counts.liked.has(m.id),
        savedByMe: saved.has(m.id),
        tags: tags.get(m.id) ?? [],
        isMine,
        // Members can edit it: through the space it lives in, over the version they read.
        spaceId: isMine ? m.spaceId : null,
        revision: isMine ? m.revision : null,
        // Hidden after a report: only its members still get it.
        hidden: Boolean(m.hiddenAt),
      };
    });
  },

  async getForViewer(viewer, memoryId) {
    const memory = await Memory.findByPk(memoryId);
    const owner = memory && (await profileService.forSpace(memory.spaceId));
    if (!memory || !audienceService.canSeeMemory(viewer, memory, owner)) throw AppError.notFound(NOT_FOUND);
    const [dto] = await this.serialize([memory], viewer, new Map([[memory.spaceId, owner]]));
    return dto;
  },

  /**
   * The acting profile's feed. following: public memories of the profiles it follows (and its own).
   * explore: public memories of every public profile. Blocked profiles never appear.
   */
  async feed(viewer, { tab, before }) {
    const me = audienceService.actingProfile(viewer);
    const where = { visibility: 'public' };
    if (tab === 'following') {
      where.id = {
        [Op.in]: [me.id, ...(await followService.followedIds(me.id))],
        ...audienceService.notBlocked(viewer),
      };
    } else {
      where.id = audienceService.notBlocked(viewer);
    }
    const profiles = await Profile.findAll({ where, include: ACTIVE_PROFILE_INCLUDE });
    return pageFrom(viewer, new Map(profiles.map((p) => [p.spaceId, p])), before);
  },

  /** The memories listed on a profile: its public ones (link-only memories never appear in lists). */
  async listForProfile(viewer, handle, { before }) {
    const profile = await profileService.findByHandle(handle);
    if (!profile || !audienceService.canSeeProfile(viewer, profile)) throw AppError.notFound('הפרופיל לא נמצא');
    return pageFrom(viewer, new Map([[profile.spaceId, profile]]), before);
  },

  /** Listed memories the profile was tagged in and approved. */
  async listTagged(viewer, handle) {
    const profile = await profileService.findByHandle(handle);
    if (!profile || !audienceService.canSeeProfile(viewer, profile)) throw AppError.notFound('הפרופיל לא נמצא');
    const ids = await tagService.approvedMemoryIds(profile.id);
    const memories = await Memory.findAll({ where: { id: { [Op.in]: ids } }, order: [['publishedAt', 'DESC']] });
    const owners = await profileService.forSpaces([...new Set(memories.map((m) => m.spaceId))]);
    const visible = memories.filter((m) => {
      const owner = owners.get(m.spaceId);
      return audienceService.isListed(m, owner) && audienceService.canSeeMemory(viewer, m, owner);
    });
    return { items: await this.serialize(visible, viewer, owners), nextBefore: null };
  },

  /** private → link → public. Public needs a public profile: it's where public memories appear. */
  async setVisibility(viewer, space, memoryId, visibility) {
    const profile = audienceService.actingProfile(viewer);
    const memory = await Memory.findOne({ where: { id: memoryId, spaceId: space.id } });
    if (!memory) throw AppError.notFound(NOT_FOUND);
    if (visibility === 'public' && profile.visibility !== 'public') {
      throw new AppError(409, 'כדי לפרסם לכולם, הפרופיל צריך להיות ציבורי', { code: 'profile_private' });
    }
    const isShared = visibility !== 'private' && visibility !== memory.visibility;
    // Out of the journal goes only what its writer chose; making it private again is anyone's.
    if (isShared) assertWriter(memory, viewer.userId, 'רק מי שכתב את החוויה יכול לשתף אותה מחוץ ליומן');
    await memory.update({
      visibility,
      // Published once: making it private and public again doesn't push it back to the top of feeds.
      publishedAt: visibility === 'public' ? (memory.publishedAt ?? new Date()) : memory.publishedAt,
    });
    if (isShared) await activityService.published(viewer.userId, memory.id);
    return { id: memory.id, visibility: memory.visibility, publishedAt: memory.publishedAt };
  },
};
