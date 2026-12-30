import { Op } from 'sequelize';
import { sequelize, MemoryMedia, Photo, Space, SpaceMember, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { matchesHash } from '../utils/passwords.js';
import { photoStorage } from './photoStorage.service.js';
import { profileService } from './profile.service.js';

/**
 * Deleting an account, as the couple chose: whoever deletes loses their personal journal, its profile in the community
 * and everything that goes with it. The shared journal stays with the partner, whole, photos included: what the one who
 * left wrote or added there stays, without their name (createdBy becomes empty), and the partner is told
 * (spaces.member_left_at). A shared journal no one is left in goes too.
 */
/**
 * Which of the user's journals go with the account and which stay, by the one rule deleting follows: the personal
 * journal goes, and a shared one stays while someone else is in it, also one disconnected long ago.
 */
async function journalsOf(userId, transaction) {
  const memberships = await SpaceMember.findAll({ where: { userId }, transaction });
  const spaces = await Space.findAll({ where: { id: memberships.map((m) => m.spaceId) }, transaction });
  const others = await SpaceMember.findAll({
    where: { spaceId: spaces.map((s) => s.id), userId: { [Op.ne]: userId } },
    transaction,
  });
  const shared = new Set(others.map((m) => m.spaceId));
  const goesWithIt = (space) => space.type === 'personal' || !shared.has(space.id);
  return { goes: spaces.filter(goesWithIt), stays: spaces.filter((space) => !goesWithIt(space)) };
}

export const accountDeletionService = {
  /**
   * What deleting would do now, for the question before it: the shared journals that stay, open with the partner
   * (`withPartner`), or closed since a disconnect (`disconnected`: kept on the server, opened by no one).
   */
  async preview(user) {
    const { stays } = await journalsOf(user.id);
    const disconnected = stays.filter((space) => space.endedAt).length;
    return { withPartner: stays.length - disconnected, disconnected };
  },

  /**
   * `confirmation` proves it's the owner, now: the password, or for an account that signs in only with Google, its
   * email typed out.
   */
  async remove(user, { password, email }) {
    if (user.passwordHash) {
      if (!(await matchesHash(password ?? '', user.passwordHash))) throw AppError.badRequest('הסיסמה לא נכונה');
    } else if ((email ?? '').trim().toLowerCase() !== user.email.toLowerCase()) {
      throw AppError.badRequest('האימייל לא תואם לחשבון');
    }

    const { photoIds, mediaIds } = await sequelize.transaction(async (transaction) => {
      const journals = await journalsOf(user.id, transaction);
      const goes = journals.goes.map((space) => space.id);
      const { stays } = journals;

      const photos = await Photo.findAll({ where: { spaceId: goes }, attributes: ['id'], transaction });
      const media = await MemoryMedia.findAll({ where: { spaceId: goes }, attributes: ['id'], transaction });
      // Not tied to the user in the database, so cleared here: who took a photo or a recording out of a shared memory,
      // and who disconnected a shared journal. The journal's name loses theirs where it was made of both names.
      await Photo.update({ removedBy: null }, { where: { removedBy: user.id }, transaction });
      await MemoryMedia.update({ removedBy: null }, { where: { removedBy: user.id }, transaction });
      await Space.update({ endedBy: null }, { where: { endedBy: user.id }, transaction });
      for (const space of stays) await profileService.withoutMember(space, user, transaction);
      // Also one disconnected already: the other one keeps it, and is told.
      for (const space of stays) await space.update({ memberLeftAt: new Date() }, { transaction });
      // The database deletes all that belongs to these spaces and to this user (ON DELETE CASCADE), and empties
      // "created by" in what stays (SET NULL).
      await Space.destroy({ where: { id: goes }, transaction });
      await User.destroy({ where: { id: user.id }, transaction });
      return { photoIds: photos.map((photo) => photo.id), mediaIds: media.map((row) => row.id) };
    });
    // After the database: a file left behind by a failure here is only wasted room, never a missing photo.
    await photoStorage.removeAll(photoIds).catch((err) => console.error('Deleted photos left on disk:', err));
    await photoStorage.removeMedia(mediaIds).catch((err) => console.error('Deleted recordings left on disk:', err));
  },
};
