import { Op } from 'sequelize';
import { Follow, Memory, Story, sequelize } from '../models/index.js';
import { audienceService } from './audience.service.js';
import { blockService } from './block.service.js';
import { followService } from './follow.service.js';
import { photoService } from './photo.service.js';
import { profileService } from './profile.service.js';
import { tagService } from './tag.service.js';

/** The privacy center: everything the acting profile shares, in one place, and a way to take it all back. */
export const privacyService = {
  async summary(viewer, space) {
    const me = audienceService.actingProfile(viewer);
    const shared = await Memory.findAll({
      where: { spaceId: space.id, visibility: { [Op.ne]: 'private' } },
      attributes: ['id', 'title', 'date', 'visibility', 'publishedAt'],
      order: [['updatedAt', 'DESC']],
    });
    const [covers, publicStories, pendingTags, following, followers, blocked] = await Promise.all([
      photoService.coversFor(shared.map((m) => m.id)),
      Story.count({ where: { profileId: me.id, visibility: 'public', expiresAt: { [Op.gt]: new Date() } } }),
      tagService.countRequests(viewer),
      Follow.count({
        where: { followerProfileId: me.id, followeeProfileId: audienceService.notHidden(viewer, 'profiles') },
      }),
      followService.followers(viewer),
      blockService.list(viewer),
    ]);
    return {
      profile: { ...profileService.toMini(me), bio: me.bio },
      shared: shared.map((m) => ({
        id: m.id,
        title: m.title,
        date: m.date,
        visibility: m.visibility,
        coverPhotoId: covers.get(m.id) ?? null,
      })),
      publicStories,
      pendingTags,
      following,
      followers,
      blocked,
    };
  },

  /** "Make everything private": the profile, every memory of this space and its active stories. */
  async lockdown(viewer, space) {
    const me = audienceService.actingProfile(viewer);
    await sequelize.transaction(async (transaction) => {
      await me.update({ visibility: 'private' }, { transaction });
      // Those in the trash too, so restoring one doesn't share it again.
      await Memory.update({ visibility: 'private' }, { where: { spaceId: space.id }, paranoid: false, transaction });
      await Story.update(
        { visibility: 'private' },
        { where: { profileId: me.id, expiresAt: { [Op.gt]: new Date() } }, transaction },
      );
    });
    return this.summary(viewer, space);
  },
};
