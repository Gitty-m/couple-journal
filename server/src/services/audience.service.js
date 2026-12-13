import { literal, Op } from 'sequelize';
import { Block, Space, SpaceMember } from '../models/index.js';
import { AppError } from '../utils/AppError.js';

/**
 * Who sees what. Every social read and write asks these rules, so privacy lives in one place.
 *
 * A viewer is someone looking: a signed-in user acting as one of their profiles (the space they're in),
 * a signed-in user with no acting profile, or an anonymous visitor following a shared link.
 * - spaceIds: the user's active spaces. Members always see everything in their own spaces.
 * - A memory in the trash is seen by no one; its space's members find it on the trash page only.
 * - blocked: profiles that blocked the acting profile or that it blocked. Blocking hides both ways.
 */

const ANONYMOUS = Object.freeze({ userId: null, profile: null, spaceIds: new Set(), blocked: new Set() });

function isMember(viewer, spaceId) {
  return viewer.spaceIds.has(spaceId);
}

function isBlocked(viewer, profileId) {
  return viewer.blocked.has(profileId);
}

/** A profile whose space still exists for its members (a disconnected couple's profile disappears). */
function isActive(profile) {
  return Boolean(profile?.Space && !profile.Space.endedAt);
}

function canSeeProfile(viewer, profile) {
  if (!isActive(profile)) return false;
  if (isMember(viewer, profile.spaceId)) return true;
  return profile.visibility === 'public' && !isBlocked(viewer, profile.id);
}

/** owner: the profile of the memory's space. link and public memories open for anyone with the link. */
function canSeeMemory(viewer, memory, owner) {
  if (memory.deletedAt) return false;
  if (isMember(viewer, memory.spaceId)) return true;
  if (memory.visibility === 'private' || !isActive(owner)) return false;
  return !isBlocked(viewer, owner.id);
}

/** Shown on the profile and in feeds: public, from a public profile. (Link-only memories are never listed.) */
function isListed(memory, owner) {
  return memory.visibility === 'public' && owner?.visibility === 'public' && isActive(owner);
}

function canSeeStory(viewer, story, owner) {
  if (new Date(story.expiresAt) <= new Date() || !isActive(owner)) return false;
  if (isMember(viewer, owner.spaceId)) return true;
  return story.visibility === 'public' && owner.visibility === 'public' && !isBlocked(viewer, owner.id);
}

export const audienceService = {
  anonymous: () => ANONYMOUS,

  async viewerFor(user, actingProfile = null) {
    const memberships = await SpaceMember.findAll({
      where: { userId: user.id },
      include: { model: Space, where: { endedAt: null }, attributes: [] },
      attributes: ['spaceId'],
    });
    const blocked = new Set();
    if (actingProfile) {
      const blocks = await Block.findAll({
        where: { [Op.or]: [{ blockerProfileId: actingProfile.id }, { blockedProfileId: actingProfile.id }] },
      });
      for (const b of blocks)
        blocked.add(b.blockerProfileId === actingProfile.id ? b.blockedProfileId : b.blockerProfileId);
    }
    return { userId: user.id, profile: actingProfile, spaceIds: new Set(memberships.map((m) => m.spaceId)), blocked };
  },

  /** The profile a write acts as. Social writes go through /spaces/:spaceId, which always sets one. */
  actingProfile(viewer) {
    if (!viewer.profile) throw AppError.unauthorized();
    return viewer.profile;
  },

  /** A where-condition leaving out blocked profiles' ids (an empty NOT IN would match nothing). */
  notBlocked(viewer) {
    return viewer.blocked.size > 0 ? { [Op.notIn]: [...viewer.blocked] } : { [Op.ne]: null };
  },

  /**
   * A where-condition for a column holding a memory's id (or another id, or nothing): not a memory in the trash.
   * Queries of memories themselves skip the trash on their own.
   */
  notInTrash() {
    const trashed = literal('(SELECT id FROM memories WHERE deleted_at IS NOT NULL)');
    return { [Op.or]: [{ [Op.is]: null }, { [Op.notIn]: trashed }] };
  },

  isMember,
  isBlocked,
  isActive,
  canSeeProfile,
  canSeeMemory,
  isListed,
  canSeeStory,
};
