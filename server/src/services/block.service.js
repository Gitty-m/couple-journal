import { Op } from 'sequelize';
import { Block, Follow, Profile, Tag, sequelize } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { audienceService } from './audience.service.js';
import { PROFILE_INCLUDE, profileService } from './profile.service.js';

/**
 * Blocking by the acting profile. It works both ways (see audience.service.js): neither profile sees the
 * other's profile, memories, stories or comments, and follows and pending tags between them are dropped.
 */
export const blockService = {
  async block(viewer, profileId) {
    const me = audienceService.actingProfile(viewer);
    const target = await profileService.findById(profileId);
    if (!target) throw AppError.notFound('הפרופיל לא נמצא');
    if (audienceService.isMember(viewer, target.spaceId)) throw AppError.badRequest('אי אפשר לחסום את עצמכם');

    await sequelize.transaction(async (transaction) => {
      await Block.findOrCreate({ where: { blockerProfileId: me.id, blockedProfileId: target.id }, transaction });
      const between = (a, b) => ({
        [Op.or]: [
          { [a]: me.id, [b]: target.id },
          { [a]: target.id, [b]: me.id },
        ],
      });
      await Follow.destroy({ where: between('followerProfileId', 'followeeProfileId'), transaction });
      await Tag.update(
        { status: 'declined' },
        { where: { status: { [Op.ne]: 'declined' }, ...between('profileId', 'taggedByProfileId') }, transaction },
      );
    });
  },

  async unblock(viewer, profileId) {
    const me = audienceService.actingProfile(viewer);
    await Block.destroy({ where: { blockerProfileId: me.id, blockedProfileId: profileId } });
  },

  /** Profiles the acting profile blocked (to unblock them in the privacy center). */
  async list(viewer) {
    const me = audienceService.actingProfile(viewer);
    const rows = await Block.findAll({
      where: { blockerProfileId: me.id, blockedProfileId: audienceService.notHidden(viewer, 'profiles') },
      include: { model: Profile, as: 'blocked', include: PROFILE_INCLUDE },
      order: [['createdAt', 'DESC']],
    });
    return rows.map((r) => profileService.toMini(r.blocked));
  },
};
