import { Op, literal } from 'sequelize';
import { Follow, Memory, Profile } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { countBy } from '../utils/countBy.js';
import { HANDLE_PATTERN } from '../validators/profile.validator.js';
import { audienceService } from './audience.service.js';
import { followService } from './follow.service.js';
import { ACTIVE_PROFILE_INCLUDE, profileService } from './profile.service.js';
import { storyService } from './story.service.js';

const DIRECTORY_PAGE = 24;

/** Public memories, followers and following, per profile. */
async function statsFor(viewer, profiles) {
  const ids = profiles.map((p) => p.id);
  const notHidden = audienceService.notHidden(viewer, 'profiles');
  const [memories, followers, following] = await Promise.all([
    countBy(
      Memory,
      'spaceId',
      profiles.map((p) => p.spaceId),
      { visibility: 'public', id: audienceService.notHidden(viewer, 'memories') },
    ),
    countBy(Follow, 'followeeProfileId', ids, { followerProfileId: notHidden }),
    countBy(Follow, 'followerProfileId', ids, { followeeProfileId: notHidden }),
  ]);
  return new Map(
    profiles.map((p) => [
      p.id,
      {
        memories: memories.get(p.spaceId) ?? 0,
        followers: followers.get(p.id) ?? 0,
        following: following.get(p.id) ?? 0,
      },
    ]),
  );
}

/** Profile pages and the profiles directory, as the viewer sees them. */
export const profileViewService = {
  async build(viewer, profile) {
    const [stats, isFollowing, stories] = await Promise.all([
      statsFor(viewer, [profile]),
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
      // Hidden after a report: only its members still get it.
      hidden: Boolean(profile.hiddenAt),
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

  async setOwnAvatar(viewer, space, userId, image) {
    const updated = await profileService.setAvatar(audienceService.actingProfile(viewer), space, userId, image);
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

  /** Public profiles to discover (the feed's suggestions), most followed first. `q` searches handles and names. */
  async directory(viewer, { q, offset }) {
    const where = { visibility: 'public', id: audienceService.notBlocked(viewer) };
    // Wildcards and control characters (a NUL breaks SQLite's LIKE) are dropped: only what a name can hold is searched
    // eslint-disable-next-line no-control-regex
    const term = q?.replace(/[%_\\\u0000-\u001f]/g, '');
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
    const [stats, followed, stories] = await Promise.all([
      statsFor(viewer, profiles),
      viewer.profile ? followService.followedIds(viewer.profile.id) : [],
      storyService.summaryFor(viewer, profiles),
    ]);
    const following = new Set(followed);

    return {
      items: profiles.map((p) => ({
        ...profileService.toMini(p),
        bio: p.bio,
        stats: stats.get(p.id),
        isMine: audienceService.isMember(viewer, p.spaceId),
        isFollowing: following.has(p.id),
        stories: stories.get(p.id) ?? { count: 0, unseen: false },
      })),
      nextOffset: profiles.length === DIRECTORY_PAGE ? offset + DIRECTORY_PAGE : null,
    };
  },
};
