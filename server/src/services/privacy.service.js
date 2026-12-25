import { Op } from 'sequelize';
import { Follow, Memory, Profile, Story, sequelize } from '../models/index.js';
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
    const elsewhere = [...viewer.spaceIds].filter((id) => id !== space.id);
    const [covers, publicStories, pendingTags, following, followers, blocked, sharedElsewhere] = await Promise.all([
      photoService.coversFor(shared.map((m) => m.id)),
      Story.count({ where: { profileId: me.id, visibility: 'public', expiresAt: { [Op.gt]: new Date() } } }),
      tagService.countRequests(viewer),
      Follow.count({
        where: { followerProfileId: me.id, followeeProfileId: audienceService.notHidden(viewer, 'profiles') },
      }),
      followService.followers(viewer),
      blockService.list(viewer),
      Memory.count({ where: { spaceId: elsewhere, visibility: { [Op.ne]: 'private' } } }),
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
      sharedElsewhere, // open to others from the viewer's other journal
    };
  },

  /**
   * "Make everything private": in every journal of the viewer, the profile, all its memories and its active stories.
   * Someone who closes everything at once doesn't expect another journal of theirs to stay open.
   */
  async lockdown(viewer, space) {
    const spaceId = [...viewer.spaceIds];
    const profiles = [...(await profileService.forSpaces(spaceId)).values()].map((profile) => profile.id);
    const toPrivate = { visibility: 'private' };
    await sequelize.transaction(async (transaction) => {
      await Profile.update(toPrivate, { where: { id: profiles }, transaction });
      // Those in the trash too, so restoring one doesn't share it again.
      await Memory.update(toPrivate, { where: { spaceId }, paranoid: false, transaction });
      await Story.update(toPrivate, {
        where: { profileId: profiles, expiresAt: { [Op.gt]: new Date() } },
        transaction,
      });
    });
    viewer.profile = await profileService.forSpace(space.id);
    return this.summary(viewer, space);
  },
};
