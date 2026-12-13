import { Op } from 'sequelize';
import { config } from '../config/index.js';
import { Memory, Profile, Story, Tag } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { audienceService } from './audience.service.js';
import { notificationService } from './notification.service.js';
import { photoService } from './photo.service.js';
import { ACTIVE_PROFILE_INCLUDE, PROFILE_INCLUDE, profileService } from './profile.service.js';

/**
 * Tags of profiles in memories and stories. Privacy first: a tag starts pending, and shows on the post and on
 * the tagged profile only after the tagged profile approves it. Only public profiles can be tagged, and only in
 * content that's shared (a private memory or story can't carry tags).
 * While tags are switched off (`config.features`) they stay as they are, and no answer carries them.
 */

/** The requested profiles that the acting profile may tag. */
async function taggableProfiles(viewer, profileIds) {
  if (profileIds.length === 0) return [];
  const profiles = await Profile.findAll({
    where: { id: { [Op.in]: profileIds }, visibility: 'public' },
    include: ACTIVE_PROFILE_INCLUDE,
  });
  return profiles.filter((p) => p.id !== viewer.profile.id && !audienceService.isBlocked(viewer, p.id));
}

/** Makes the subject's tags exactly `profileIds`: removes the others, adds new ones as pending (and notifies). */
async function syncTags(viewer, subjectType, subjectId, profileIds, notifyAbout) {
  const me = audienceService.actingProfile(viewer);
  const wanted = await taggableProfiles(viewer, profileIds);
  const wantedIds = new Set(wanted.map((p) => p.id));
  const existing = await Tag.findAll({ where: { subjectType, subjectId } });

  const removed = existing.filter((t) => !wantedIds.has(t.profileId)).map((t) => t.id);
  if (removed.length) await Tag.destroy({ where: { id: { [Op.in]: removed } } });

  const already = new Set(existing.map((t) => t.profileId));
  for (const profile of wanted.filter((p) => !already.has(p.id))) {
    const tag = await Tag.create({ subjectType, subjectId, profileId: profile.id, taggedByProfileId: me.id });
    await notificationService.notify({
      recipientProfileId: profile.id,
      actorProfileId: me.id,
      type: 'tag',
      tagId: tag.id,
      ...notifyAbout,
    });
  }
}

/** Map subjectId → tags, loaded with their profiles. */
async function tagsBySubject(subjectType, subjectIds, statuses) {
  const map = new Map();
  if (subjectIds.length === 0 || !config.features.tags) return map;
  const tags = await Tag.findAll({
    where: { subjectType, subjectId: { [Op.in]: subjectIds }, status: { [Op.in]: statuses } },
    include: { model: Profile, as: 'profile', include: PROFILE_INCLUDE },
    order: [['createdAt', 'ASC']],
  });
  for (const tag of tags) {
    if (!map.has(tag.subjectId)) map.set(tag.subjectId, []);
    map.get(tag.subjectId).push(tag);
  }
  return map;
}

/** Tags of the acting profile that wait for its approval, on things it may still see (a subject is a memory or a story). */
const pendingFor = (viewer) => ({
  profileId: audienceService.actingProfile(viewer).id,
  status: 'pending',
  ...(!config.features.stories && { subjectType: 'memory' }),
  taggedByProfileId: audienceService.notBlocked(viewer),
  subjectId: {
    [Op.and]: [
      audienceService.notInTrash(),
      audienceService.notHidden(viewer, 'memories'),
      audienceService.notHidden(viewer, 'stories'),
    ],
  },
});

export const tagService = {
  async setMemoryTags(viewer, space, memoryId, profileIds) {
    const memory = await Memory.findOne({ where: { id: memoryId, spaceId: space.id } });
    if (!memory) throw AppError.notFound('החוויה לא נמצאה');
    if (memory.visibility === 'private' && profileIds.length > 0) {
      throw AppError.conflict('כדי לתייג, צריך קודם לשתף את החוויה (בקישור או לכולם)');
    }
    await syncTags(viewer, 'memory', memory.id, profileIds, { memoryId: memory.id });
    return (await this.forViewer(viewer, 'memory', [memory.id], { spaceIds: [memory.spaceId] })).get(memory.id) ?? [];
  },

  async setStoryTags(viewer, story, profileIds) {
    if (!config.features.tags) return;
    await syncTags(viewer, 'story', story.id, profileIds, { storyId: story.id });
  },

  /**
   * Tags to show on subjects, Map subjectId → [{ tagId, status, ...profile }]. The subject's own members
   * (spaceIds: each subject's space, in the same order) also see pending tags; everyone else only approved
   * tags of profiles they can see.
   */
  async forViewer(viewer, subjectType, subjectIds, { spaceIds }) {
    const ownerOf = new Map(subjectIds.map((id, i) => [id, spaceIds[i]]));
    const tags = await tagsBySubject(subjectType, subjectIds, ['pending', 'approved']);
    const result = new Map();
    for (const [subjectId, list] of tags) {
      const isOwner = audienceService.isMember(viewer, ownerOf.get(subjectId));
      const shown = list.filter((t) =>
        isOwner
          ? audienceService.isActive(t.profile) && !audienceService.isHidden(viewer, t.profile, t.profile.spaceId)
          : t.status === 'approved' && audienceService.canSeeProfile(viewer, t.profile),
      );
      result.set(
        subjectId,
        shown.map((t) => ({ tagId: t.id, status: t.status, ...profileService.toMini(t.profile) })),
      );
    }
    return result;
  },

  /** How many tags wait for the acting profile's approval. */
  async countRequests(viewer) {
    if (!config.features.tags) return 0;
    return Tag.count({ where: pendingFor(viewer) });
  },

  /** Tags waiting for the acting profile's approval, with what they're on. */
  async requests(viewer) {
    const tags = await Tag.findAll({
      where: pendingFor(viewer),
      include: { model: Profile, as: 'taggedBy', include: PROFILE_INCLUDE },
      order: [['createdAt', 'DESC']],
    });
    const memoryIds = tags.filter((t) => t.subjectType === 'memory').map((t) => t.subjectId);
    const storyIds = tags.filter((t) => t.subjectType === 'story').map((t) => t.subjectId);
    const [memories, stories, covers] = await Promise.all([
      Memory.findAll({ where: { id: { [Op.in]: memoryIds } }, attributes: ['id', 'title'] }),
      Story.findAll({ where: { id: { [Op.in]: storyIds } }, attributes: ['id', 'kind', 'text', 'expiresAt'] }),
      photoService.coversFor(memoryIds),
    ]);
    const memoryById = new Map(memories.map((m) => [m.id, m]));
    const storyById = new Map(stories.map((s) => [s.id, s]));

    return tags.map((t) => {
      const memory = memoryById.get(t.subjectId);
      const story = storyById.get(t.subjectId);
      return {
        id: t.id,
        subjectType: t.subjectType,
        createdAt: t.createdAt,
        taggedBy: profileService.toMini(t.taggedBy),
        memory: memory ? { id: memory.id, title: memory.title, coverPhotoId: covers.get(memory.id) ?? null } : null,
        story: story
          ? { id: story.id, kind: story.kind, text: story.text, active: new Date(story.expiresAt) > new Date() }
          : null,
      };
    });
  },

  /** Approves or declines a tag of the acting profile (declining an approved tag removes it from view). */
  async respond(viewer, tagId, status) {
    const me = audienceService.actingProfile(viewer);
    const tag = await Tag.findOne({ where: { id: tagId, profileId: me.id } });
    if (!tag) throw AppError.notFound('התיוג לא נמצא');
    await tag.update({ status });
    return { id: tag.id, status: tag.status };
  },

  /** Ids of memories the profile is tagged in (approved). */
  async approvedMemoryIds(profileId) {
    const tags = await Tag.findAll({
      where: { profileId, subjectType: 'memory', status: 'approved' },
      attributes: ['subjectId'],
      order: [['updatedAt', 'DESC']],
    });
    return tags.map((t) => t.subjectId);
  },

  async removeForSubjects(subjectType, subjectIds) {
    if (subjectIds.length === 0) return;
    await Tag.destroy({ where: { subjectType, subjectId: { [Op.in]: subjectIds } } });
  },
};
