import { Op, literal } from 'sequelize';
import { Follow, Memory, Profile } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { countBy } from '../utils/countBy.js';
import { HANDLE_PATTERN } from '../validators/profile.validator.js';
import { audienceService } from './audience.service.js';
import { followService } from './follow.service.js';
import { photoService } from './photo.service.js';
import { ACTIVE_PROFILE_INCLUDE, profileService } from './profile.service.js';
import { storyService } from './story.service.js';

const DIRECTORY_PAGE = 24;
const PREVIEW_PHOTOS = 3;

/** Public memories, followers and following, per profile. */
async function statsFor(profiles) {
  const ids = profiles.map((p) => p.id);
  const [memories, followers, following] = await Promise.all([
    countBy(Memory, 'spaceId', profiles.map((p) => p.spaceId), { visibility: 'public' }),
    countBy(Follow, 'followeeProfileId', ids),
    countBy(Follow, 'followerProfileId', ids),
  ]);
  return new Map(
    profiles.map((p) => [
      p.id,
      { memories: memories.get(p.spaceId) ?? 0, followers: followers.get(p.id) ?? 0, following: following.get(p.id) ?? 0 },
    ]),
  );
}

/** Covers of each profile's latest public memories: Map spaceId → [photo ids]. */
async function previewPhotos(spaceIds) {
  const memories = await Memory.findAll({
    where: { spaceId: { [Op.in]: spaceIds }, visibility: 'public', publishedAt: { [Op.ne]: null } },
    attributes: ['id', 'spaceId'],
    order: [['publishedAt', 'DESC']],
    limit: spaceIds.length * 6,
  });
  const covers = await photoService.coversFor(memories.map((m) => m.id));
  const previews = new Map();
  for (const m of memories) {
    const list = previews.get(m.spaceId) ?? [];
    if (covers.has(m.id) && list.length < PREVIEW_PHOTOS) list.push(covers.get(m.id));
    previews.set(m.spaceId, list);
  }
  return previews;
}

/** Profile pages and the profiles directory, as the viewer sees them. */
export const profileViewService = {
  async build(viewer, profile) {
    const [stats, isFollowing, stories] = await Promise.all([
      statsFor([profile]),
      followService.isFollowing(viewer.profile?.id, profile.id),
      storyService.summaryFor(viewer, [profile]),
    ]);
    const isMine = audienceService.isMember(viewer, profile.spaceId);
    return {
      ...profileService.toMini(profile),
      bio: profile.bio,
      stats: stats.get(profile.id),
      isMine,
      // Members edit it through its space.
      spaceId: isMine ? profile.spaceId : null,
      isFollowing,
      stories: stories.get(profile.id) ?? { count: 0, unseen: false },
    };
  },

  async byHandle(viewer, handle) {
    const profile = await profileService.findByHandle(handle);
    if (!profile || !audienceService.canSeeProfile(viewer, profile)) throw AppError.notFound('הפרופיל לא נמצא');
    return this.build(viewer, profile);
  },

  /** The acting profile, as its own members see it. */
  async own(viewer) {
    return this.build(viewer, audienceService.actingProfile(viewer));
  },

  async updateOwn(viewer, data) {
    const updated = await profileService.update(audienceService.actingProfile(viewer), data);
    return this.build({ ...viewer, profile: updated }, updated);
  },

  async setOwnAvatar(viewer, space, userId, images, meta) {
    const updated = await profileService.setAvatar(audienceService.actingProfile(viewer), space, userId, images, meta);
    return this.build({ ...viewer, profile: updated }, updated);
  },

  async removeOwnAvatar(viewer) {
    const updated = await profileService.removeAvatar(audienceService.actingProfile(viewer));
    return this.build({ ...viewer, profile: updated }, updated);
  },

  /** Whether a handle is well-formed and free (the acting profile's current handle counts as free). */
  async checkHandle(viewer, handle) {
    const valid = HANDLE_PATTERN.test(handle);
    const available = valid && (await profileService.isHandleAvailable(handle, viewer.profile?.id));
    return { handle, valid, available };
  },

  /**
   * Public profiles to discover, most followed first, with a few of their latest photos.
   * `q` searches handles and names.
   */
  async directory(viewer, { q, offset }) {
    const where = { visibility: 'public', id: audienceService.notBlocked(viewer) };
    const term = q?.replace(/[%_\\]/g, '');
    if (term) where[Op.or] = [{ handle: { [Op.like]: `%${term}%` } }, { displayName: { [Op.like]: `%${term}%` } }];

    const profiles = await Profile.findAll({
      where,
      include: ACTIVE_PROFILE_INCLUDE,
      order: [
        [literal('(SELECT COUNT(*) FROM follows WHERE follows.followee_profile_id = "Profile"."id")'), 'DESC'],
        ['createdAt', 'DESC'],
      ],
      limit: DIRECTORY_PAGE,
      offset,
    });
    const [stats, previews, followed, stories] = await Promise.all([
      statsFor(profiles),
      previewPhotos(profiles.map((p) => p.spaceId)),
      viewer.profile ? followService.followedIds(viewer.profile.id) : [],
      storyService.summaryFor(viewer, profiles),
    ]);
    const following = new Set(followed);

    return {
      items: profiles.map((p) => ({
        ...profileService.toMini(p),
        bio: p.bio,
        stats: stats.get(p.id),
        previewPhotoIds: previews.get(p.spaceId) ?? [],
        isMine: audienceService.isMember(viewer, p.spaceId),
        isFollowing: following.has(p.id),
        stories: stories.get(p.id) ?? { count: 0, unseen: false },
      })),
      nextOffset: profiles.length === DIRECTORY_PAGE ? offset + DIRECTORY_PAGE : null,
    };
  },
};
