import { randomInt } from 'node:crypto';
import { Op, UniqueConstraintError } from 'sequelize';
import { Profile, Space, SpaceMember, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { photoService } from './photo.service.js';

/** Loaded with every profile: the space's type (couple/personal) and whether it still exists. */
export const PROFILE_INCLUDE = Object.freeze({ model: Space, attributes: ['id', 'type', 'endedAt'] });
/** Same, but only profiles of active spaces (disconnected couples' profiles disappear). */
export const ACTIVE_PROFILE_INCLUDE = Object.freeze({ ...PROFILE_INCLUDE, where: { endedAt: null } });

/** Handles that would read like the app itself. */
const RESERVED_HANDLES = new Set([
  'admin',
  'api',
  'app',
  'zugi',
  'support',
  'help',
  'settings',
  'privacy',
  'login',
  'register',
  'about',
  'feed',
  'explore',
  'profile',
  'profiles',
  'notifications',
  'me',
  'u',
  'm',
  'official',
]);

const HANDLE_TAKEN = 'שם המשתמש הזה תפוס, נסו אחר';

async function generateHandle() {
  for (let attempt = 0; attempt < 20; attempt++) {
    const handle = `zugi${randomInt(1000, 100000)}`;
    if (!(await Profile.findOne({ where: { handle }, attributes: ['id'] }))) return handle;
  }
  return `zugi${Date.now()}`;
}

/** "דנה ויואב" for a couple (whoever opens the profile first is named first), the user's name for a personal one. */
async function defaultDisplayName(space, userId) {
  const members = await SpaceMember.findAll({
    where: { spaceId: space.id },
    include: { model: User, attributes: ['id', 'name'] },
  });
  members.sort((a, b) => Number(b.userId === userId) - Number(a.userId === userId));
  const names = members.map((m) => m.User?.name).filter(Boolean);
  if (space.type === 'personal') return names[0] ?? 'הפרופיל שלי';
  if (names.length === 2) return `${names[0]} ו${names[1]}`;
  return names[0] ? `${names[0]} ובן/בת הזוג` : 'הפרופיל הזוגי';
}

/**
 * Profiles: one per space, created on first use (private, with a generated handle the owners can change).
 * This is the low-level part every social service shares; pages are put together in profileView.service.js.
 */
export const profileService = {
  /** The small shape a profile takes wherever it appears (feed cards, comments, notifications, tags). */
  toMini(profile) {
    return {
      id: profile.id,
      handle: profile.handle,
      displayName: profile.displayName,
      avatarPhotoId: profile.avatarPhotoId,
      kind: profile.Space?.type ?? null,
      visibility: profile.visibility,
    };
  },

  /**
   * `leaver` leaves the shared journal for good (a deleted account). A name the journal got from both of them ("דנה
   * ויואב") becomes the one of who stays; a name the couple wrote themselves stays as they wrote it.
   */
  async withoutMember(space, leaver, transaction) {
    const profile = await Profile.findOne({ where: { spaceId: space.id }, transaction });
    if (!profile || !leaver.name) return;
    const stays = await SpaceMember.findAll({
      where: { spaceId: space.id, userId: { [Op.ne]: leaver.id } },
      include: { model: User, attributes: ['name'] },
      transaction,
    });
    const others = stays.map((m) => m.User?.name).filter(Boolean);
    const given = [
      `${leaver.name} ובן/בת הזוג`,
      ...others.flatMap((o) => [`${leaver.name} ו${o}`, `${o} ו${leaver.name}`]),
    ];
    if (given.includes(profile.displayName))
      await profile.update({ displayName: others[0] ? `${others[0]} ובן/בת הזוג` : 'הפרופיל הזוגי' }, { transaction });
  },

  async getOrCreateForSpace(space, userId) {
    const existing = await this.forSpace(space.id);
    if (existing) return existing;
    try {
      await Profile.create({
        spaceId: space.id,
        handle: await generateHandle(),
        displayName: await defaultDisplayName(space, userId),
      });
    } catch (err) {
      // Another request created it at the same moment: use that one.
      if (!(err instanceof UniqueConstraintError)) throw err;
    }
    return this.forSpace(space.id);
  },

  forSpace(spaceId) {
    return Profile.findOne({ where: { spaceId }, include: PROFILE_INCLUDE });
  },

  /** Map spaceId → profile, for the spaces that have one. */
  async forSpaces(spaceIds) {
    const profiles = await Profile.findAll({ where: { spaceId: { [Op.in]: spaceIds } }, include: PROFILE_INCLUDE });
    return new Map(profiles.map((p) => [p.spaceId, p]));
  },

  findById(id) {
    return Profile.findByPk(id, { include: PROFILE_INCLUDE });
  },

  /** Map id → profile. */
  async findByIds(ids) {
    if (ids.length === 0) return new Map();
    const profiles = await Profile.findAll({ where: { id: { [Op.in]: ids } }, include: PROFILE_INCLUDE });
    return new Map(profiles.map((p) => [p.id, p]));
  },

  findByHandle(handle) {
    return Profile.findOne({ where: { handle: String(handle).toLowerCase() }, include: PROFILE_INCLUDE });
  },

  async isHandleAvailable(handle, exceptProfileId = null) {
    if (RESERVED_HANDLES.has(handle)) return false;
    const taken = await Profile.findOne({ where: { handle }, attributes: ['id'] });
    return !taken || taken.id === exceptProfileId;
  },

  async update(profile, data) {
    if (data.handle && data.handle !== profile.handle && !(await this.isHandleAvailable(data.handle, profile.id))) {
      throw AppError.conflict(HANDLE_TAKEN);
    }
    try {
      await profile.update(data);
    } catch (err) {
      if (err instanceof UniqueConstraintError) throw AppError.conflict(HANDLE_TAKEN);
      throw err;
    }
    return this.findById(profile.id);
  },

  /** Replaces the profile picture with an uploaded one (the old picture is deleted). */
  async setAvatar(profile, space, userId, image) {
    const photo = await photoService.create(space, userId, image, {}, { purpose: 'avatar' });
    const previous = profile.avatarPhotoId;
    await profile.update({ avatarPhotoId: photo.id });
    if (previous) await photoService.removeByIds([previous]);
    return this.findById(profile.id);
  },

  async removeAvatar(profile) {
    const previous = profile.avatarPhotoId;
    await profile.update({ avatarPhotoId: null });
    if (previous) await photoService.removeByIds([previous]);
    return this.findById(profile.id);
  },
};
