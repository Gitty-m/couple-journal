import { Follow, Profile } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { audienceService } from './audience.service.js';
import { notificationService } from './notification.service.js';
import { PROFILE_INCLUDE, profileService } from './profile.service.js';

const NOT_FOUND = 'הפרופיל לא נמצא';

/** Follows are made by the acting profile. Only public profiles can be followed. */
export const followService = {
  async follow(viewer, profileId) {
    const me = audienceService.actingProfile(viewer);
    const target = await profileService.findById(profileId);
    if (!target || target.visibility !== 'public' || !audienceService.canSeeProfile(viewer, target)) {
      throw AppError.notFound(NOT_FOUND);
    }
    if (target.id === me.id) throw AppError.badRequest('אי אפשר לעקוב אחרי עצמכם');

    const [, created] = await Follow.findOrCreate({
      where: { followerProfileId: me.id, followeeProfileId: target.id },
    });
    if (created)
      await notificationService.notify({ recipientProfileId: target.id, actorProfileId: me.id, type: 'follow' });
  },

  async unfollow(viewer, profileId) {
    const me = audienceService.actingProfile(viewer);
    await Follow.destroy({ where: { followerProfileId: me.id, followeeProfileId: profileId } });
  },

  /** Stops someone from following the acting profile (privacy: they no longer get its stories in their bar). */
  async removeFollower(viewer, profileId) {
    const me = audienceService.actingProfile(viewer);
    await Follow.destroy({ where: { followerProfileId: profileId, followeeProfileId: me.id } });
  },

  async isFollowing(followerProfileId, followeeProfileId) {
    if (!followerProfileId) return false;
    return Boolean(await Follow.findOne({ where: { followerProfileId, followeeProfileId } }));
  },

  /** Ids of the profiles `profileId` follows. */
  async followedIds(profileId) {
    const rows = await Follow.findAll({ where: { followerProfileId: profileId }, attributes: ['followeeProfileId'] });
    return rows.map((r) => r.followeeProfileId);
  },

  /** Who follows the acting profile (shown only to its members, in the privacy center). */
  async followers(viewer) {
    const me = audienceService.actingProfile(viewer);
    const rows = await Follow.findAll({
      where: { followeeProfileId: me.id, followerProfileId: audienceService.notHidden(viewer, 'profiles') },
      include: { model: Profile, as: 'follower', include: PROFILE_INCLUDE },
      order: [['createdAt', 'DESC']],
    });
    return rows.map((r) => profileService.toMini(r.follower));
  },

  async following(viewer) {
    const me = audienceService.actingProfile(viewer);
    const rows = await Follow.findAll({
      where: { followerProfileId: me.id },
      include: { model: Profile, as: 'followee', include: PROFILE_INCLUDE },
      order: [['createdAt', 'DESC']],
    });
    return rows
      .filter((r) => audienceService.canSeeProfile(viewer, r.followee))
      .map((r) => profileService.toMini(r.followee));
  },
};
