import { literal, Op } from 'sequelize';
import { config } from '../config/index.js';
import { Block, sequelize, Space, SpaceMember } from '../models/index.js';
import { AppError } from '../utils/AppError.js';

/**
 * Who sees what. Every social read and write asks these rules, so privacy lives in one place.
 *
 * A viewer is someone looking: a signed-in user acting as one of their profiles (the space they're in),
 * a signed-in user with no acting profile, or an anonymous visitor following a shared link.
 * - spaceIds: the user's active spaces. Members always see everything in their own spaces.
 * - A memory in the trash is seen by no one; its space's members find it on the trash page only.
 * - Content hidden after a report (`hiddenAt`, report.service.js) is seen by its space's members only, and a hidden
 *   profile hides everything it has. Making it public again doesn't bring it back.
 * - A comment that a member wrote while the memory was private (`onlySpaceId`) stays between that journal's members.
 * - blocked: profiles that blocked the acting profile or that it blocked. Blocking hides both ways.
 */

const ANONYMOUS = Object.freeze({ userId: null, profile: null, spaceIds: new Set(), blocked: new Set() });

function isMember(viewer, spaceId) {
  return viewer.spaceIds.has(spaceId);
}

function isBlocked(viewer, profileId) {
  return viewer.blocked.has(profileId);
}

/** Hidden after a report, unless the viewer is one of its members. */
function isHidden(viewer, { hiddenAt }, spaceId) {
  return Boolean(hiddenAt) && !isMember(viewer, spaceId);
}

/** A profile whose space still exists for its members (a disconnected couple's profile disappears). */
function isActive(profile) {
  return Boolean(profile?.Space && !profile.Space.endedAt);
}

function canSeeProfile(viewer, profile) {
  if (!isActive(profile)) return false;
  if (isMember(viewer, profile.spaceId)) return true;
  return profile.visibility === 'public' && !profile.hiddenAt && !isBlocked(viewer, profile.id);
}

/** A profile picture shows wherever the profile appears: in comments, tags and notifications, even of a private one. */
function canSeeAvatar(viewer, profile) {
  return isActive(profile) && !isHidden(viewer, profile, profile.spaceId) && !isBlocked(viewer, profile.id);
}

/** owner: the profile of the memory's space. link and public memories open for anyone with the link. */
function canSeeMemory(viewer, memory, owner) {
  if (memory.deletedAt) return false;
  if (isMember(viewer, memory.spaceId)) return true;
  if (memory.visibility === 'private' || !isActive(owner) || memory.hiddenAt || owner.hiddenAt) return false;
  return !isBlocked(viewer, owner.id);
}

/** Shown on the profile and in feeds: public, from a public profile. (Link-only memories are never listed.) */
function isListed(memory, owner) {
  if (memory.hiddenAt || owner?.hiddenAt) return false;
  return memory.visibility === 'public' && owner?.visibility === 'public' && isActive(owner);
}

/** While stories are switched off (`config.features`), they're seen by no one. */
function canSeeStory(viewer, story, owner) {
  if (!config.features.stories) return false;
  if (new Date(story.expiresAt) <= new Date() || !isActive(owner)) return false;
  if (isMember(viewer, owner.spaceId)) return true;
  if (story.hiddenAt || owner.hiddenAt) return false;
  return story.visibility === 'public' && owner.visibility === 'public' && !isBlocked(viewer, owner.id);
}

/**
 * A subquery of the ids in one table that are hidden from this viewer: hidden themselves, or with the profile they
 * belong to, or (a reply) with the comment they answer. What the viewer's own spaces have isn't hidden from them.
 */
function hiddenIds(viewer, table, blocked = []) {
  const list = (ids) => [...ids].map((id) => sequelize.escape(id)).join(', ');
  const own = list(viewer.spaceIds);
  const notOwn = own ? `space_id NOT IN (${own})` : 'TRUE';
  const notOurs = own ? `profile_id NOT IN (SELECT id FROM profiles WHERE space_id IN (${own}))` : 'TRUE';
  const profiles = (column) => `SELECT ${column} FROM profiles WHERE hidden_at IS NOT NULL AND ${notOwn}`;
  // What the members wrote to each other while the memory was private stays theirs when it's opened to others
  const betweenOthers = `(only_space_id IS NOT NULL AND ${own ? `only_space_id NOT IN (${own})` : 'TRUE'})`;
  const ofProfiles = `(hidden_at IS NOT NULL AND ${notOurs}) OR profile_id IN (${profiles('id')})`;
  const queries = {
    profiles: profiles('id') + (blocked.length ? ` UNION SELECT id FROM profiles WHERE id IN (${list(blocked)})` : ''),
    memories: `SELECT id FROM memories WHERE (hidden_at IS NOT NULL AND ${notOwn}) OR space_id IN (${profiles('space_id')})`,
    stories: `SELECT id FROM stories WHERE ${ofProfiles}`,
    memory_comments: `SELECT id FROM memory_comments WHERE ${ofProfiles} OR ${betweenOthers}
      OR parent_id IN (SELECT id FROM memory_comments WHERE ${ofProfiles} OR ${betweenOthers})`,
  };
  return literal(`(${queries[table]})`);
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

  /**
   * A where-condition leaving out the ids of blocked and hidden profiles. A single NOT IN, so it can be joined with
   * another operator on the same column: beside an `Op.and` or an `Op.or`, Sequelize silently drops the others.
   */
  notBlocked(viewer) {
    return { [Op.notIn]: hiddenIds(viewer, 'profiles', [...viewer.blocked]) };
  },

  /**
   * A where-condition for a column holding an id of `table` (profiles, memories, stories or memory_comments), or
   * nothing: not something hidden from this viewer. Every list of social content made in SQL needs it. With another
   * condition on the same column, put both in an `Op.and`.
   */
  notHidden(viewer, table) {
    return { [Op.or]: [{ [Op.is]: null }, { [Op.notIn]: hiddenIds(viewer, table) }] };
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
  isHidden,
  isActive,
  canSeeProfile,
  canSeeAvatar,
  canSeeMemory,
  isListed,
  canSeeStory,
};
