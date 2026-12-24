import { Op } from 'sequelize';
import { Memory, Photo, Profile, Story, StoryView } from '../models/index.js';
import { STORY_LIFETIME_MS } from '../models/Story.js';
import { AppError } from '../utils/AppError.js';
import { countBy } from '../utils/countBy.js';
import { audienceService } from './audience.service.js';
import { followService } from './follow.service.js';
import { notificationService } from './notification.service.js';
import { photoService } from './photo.service.js';
import { ACTIVE_PROFILE_INCLUDE, PROFILE_INCLUDE, profileService } from './profile.service.js';
import { assertWriter } from './spaceScopedCrud.service.js';
import { tagService } from './tag.service.js';

const NOT_FOUND = 'הסטורי לא נמצא';
const STORY_INCLUDE = [
  { model: Photo, as: 'photo', attributes: ['id', 'width', 'height'] },
  { model: Profile, as: 'profile', include: PROFILE_INCLUDE },
];

/** Stories of the last day that aren't hidden, and don't recommend a hidden profile or share a hidden memory. */
const shown = (viewer) => ({
  expiresAt: { [Op.gt]: new Date() },
  id: audienceService.notHidden(viewer, 'stories'),
  refProfileId: audienceService.notHidden(viewer, 'profiles'),
  refMemoryId: audienceService.notHidden(viewer, 'memories'),
});

async function findRefs(viewer, { kind, refProfileId, refMemoryId, visibility }, space) {
  if (kind === 'profile') {
    const profile = await profileService.findById(refProfileId);
    const recommendable =
      profile?.visibility === 'public' &&
      audienceService.canSeeProfile(viewer, profile) &&
      profile.id !== viewer.profile.id;
    if (!recommendable) throw AppError.notFound('הפרופיל לא נמצא');
    return { refProfile: profile };
  }
  if (kind === 'memory') {
    const memory = await Memory.findOne({ where: { id: refMemoryId, spaceId: space.id } });
    if (!memory) throw AppError.notFound('החוויה לא נמצאה');
    // A public story can't point at a memory its viewers aren't allowed to open.
    if (visibility === 'public' && memory.visibility === 'private') {
      throw new AppError(409, 'כדי לשתף חוויה בסטורי ציבורי, צריך קודם לשתף אותה', { code: 'memory_private' });
    }
    // Listing a link-only memory in a public story takes it further out: its writer's choice alone.
    if (visibility === 'public' && memory.visibility !== 'public')
      assertWriter(memory, viewer.userId, 'רק מי שכתב את החוויה יכול לשתף אותה בסטורי ציבורי');
    return { refMemory: memory };
  }
  return {};
}

async function destroyStories(stories) {
  const ids = stories.map((s) => s.id);
  if (ids.length === 0) return;
  await photoService.removeForStories(ids);
  await tagService.removeForSubjects('story', ids);
  await Story.destroy({ where: { id: { [Op.in]: ids } } });
}

/** What the form can't know by itself: whether this profile may share it, and that nothing is missing. */
function checkNew(me, data, image) {
  if (data.visibility === 'public' && me.visibility !== 'public') {
    throw new AppError(409, 'כדי לשתף סטורי עם כולם, הפרופיל צריך להיות ציבורי', { code: 'profile_private' });
  }
  if (data.kind === 'photo' && !image) throw AppError.badRequest('נא לבחור תמונה');
  if (data.visibility === 'private' && data.tagProfileIds.length > 0) {
    throw AppError.badRequest('אפשר לתייג רק בסטורי שמשותף עם כולם');
  }
}

/**
 * Stories: 24 hours, then gone. Kinds: a photo, text on a background, a recommendation of another profile,
 * or one of our memories. Private stories are for the space's members ("just us"); public ones reach followers.
 */
export const storyService = {
  async create(viewer, space, userId, data, image) {
    const me = audienceService.actingProfile(viewer);
    checkNew(me, data, image);
    const { refProfile, refMemory } = await findRefs(viewer, data, space);

    const story = await Story.create({
      profileId: me.id,
      createdBy: userId,
      kind: data.kind,
      text: data.text,
      background: data.background,
      refProfileId: refProfile?.id ?? null,
      refMemoryId: refMemory?.id ?? null,
      visibility: data.visibility,
      expiresAt: new Date(Date.now() + STORY_LIFETIME_MS),
    });
    try {
      if (image) await photoService.create(space, userId, image, {}, { purpose: 'story', storyId: story.id });
    } catch (err) {
      await story.destroy();
      throw err;
    }

    if (data.visibility === 'public') {
      await tagService.setStoryTags(viewer, story, data.tagProfileIds);
      if (refProfile) {
        await notificationService.notify({
          recipientProfileId: refProfile.id,
          actorProfileId: me.id,
          type: 'recommend',
          storyId: story.id,
        });
      }
    }
    const [dto] = await this.serialize([await Story.findByPk(story.id, { include: STORY_INCLUDE })], viewer);
    return dto;
  },

  /**
   * The stories bar: the user's own profiles (all their stories) and the public stories of profiles the acting
   * profile follows. Own first, then profiles with stories not seen yet, then the most recent.
   */
  async feed(viewer) {
    const me = audienceService.actingProfile(viewer);
    const own = await Profile.findAll({ where: { spaceId: { [Op.in]: [...viewer.spaceIds] } }, attributes: ['id'] });
    const followed = await Profile.findAll({
      where: {
        id: { [Op.in]: await followService.followedIds(me.id), ...audienceService.notBlocked(viewer) },
        visibility: 'public',
      },
      include: ACTIVE_PROFILE_INCLUDE,
      attributes: ['id'],
    });
    const stories = await Story.findAll({
      where: {
        ...shown(viewer),
        [Op.or]: [
          { profileId: { [Op.in]: own.map((p) => p.id) } },
          { profileId: { [Op.in]: followed.map((p) => p.id) }, visibility: 'public' },
        ],
      },
      include: STORY_INCLUDE,
      order: [['createdAt', 'ASC']],
    });
    const dtos = await this.serialize(stories, viewer);

    const groups = new Map();
    stories.forEach((story, i) => {
      if (!groups.has(story.profileId)) {
        groups.set(story.profileId, {
          profile: profileService.toMini(story.profile),
          isMine: audienceService.isMember(viewer, story.profile.spaceId),
          stories: [],
        });
      }
      groups.get(story.profileId).stories.push(dtos[i]);
    });
    const rank = (g) => {
      if (g.profile.id === me.id) return 0;
      return g.isMine ? 1 : 2;
    };
    return [...groups.values()]
      .map((g) => ({ ...g, hasUnseen: g.stories.some((s) => !s.seen) }))
      .sort(
        (a, b) =>
          rank(a) - rank(b) ||
          Number(b.hasUnseen) - Number(a.hasUnseen) ||
          new Date(b.stories.at(-1).createdAt) - new Date(a.stories.at(-1).createdAt),
      );
  },

  /** A profile's active stories the viewer may see (opening the ring on a profile page). */
  async forProfile(viewer, handle) {
    const profile = await profileService.findByHandle(handle);
    if (!profile || !audienceService.canSeeProfile(viewer, profile)) throw AppError.notFound('הפרופיל לא נמצא');
    const stories = await Story.findAll({
      where: { ...shown(viewer), profileId: profile.id },
      include: STORY_INCLUDE,
      order: [['createdAt', 'ASC']],
    });
    return this.serialize(
      stories.filter((s) => audienceService.canSeeStory(viewer, s, s.profile)),
      viewer,
    );
  },

  /** Map profileId → { count, unseen } of active stories the viewer may see. */
  async summaryFor(viewer, profiles) {
    const ids = profiles.map((p) => p.id);
    const summary = new Map();
    if (ids.length === 0) return summary;
    const stories = await Story.findAll({
      where: { ...shown(viewer), profileId: { [Op.in]: ids } },
      include: { model: Profile, as: 'profile', include: PROFILE_INCLUDE },
      attributes: ['id', 'profileId', 'visibility', 'expiresAt', 'hiddenAt'],
    });
    const visible = stories.filter((s) => audienceService.canSeeStory(viewer, s, s.profile));
    const seen = await this.seenBy(
      viewer,
      visible.map((s) => s.id),
    );
    for (const s of visible) {
      const entry = summary.get(s.profileId) ?? { count: 0, unseen: false };
      entry.count += 1;
      entry.unseen ||= !seen.has(s.id) && !audienceService.isMember(viewer, s.profile.spaceId);
      summary.set(s.profileId, entry);
    }
    return summary;
  },

  async seenBy(viewer, storyIds) {
    if (!viewer.profile || storyIds.length === 0) return new Set();
    const views = await StoryView.findAll({
      where: { profileId: viewer.profile.id, storyId: { [Op.in]: storyIds } },
      attributes: ['storyId'],
    });
    return new Set(views.map((v) => v.storyId));
  },

  /** One story, if the viewer may see it, with its profile. */
  async visible(viewer, storyId) {
    const story = await Story.findOne({
      where: { [Op.and]: [{ id: storyId }, shown(viewer)] },
      include: { model: Profile, as: 'profile', include: PROFILE_INCLUDE },
    });
    if (!story || !audienceService.canSeeStory(viewer, story, story.profile)) throw AppError.notFound(NOT_FOUND);
    return story;
  },

  /** Records that the acting profile saw a story. The owners' own views don't count. */
  async markViewed(viewer, storyId) {
    const me = audienceService.actingProfile(viewer);
    const story = await this.visible(viewer, storyId);
    if (!audienceService.isMember(viewer, story.profile.spaceId)) {
      await StoryView.findOrCreate({ where: { storyId: story.id, profileId: me.id } });
    }
  },

  async remove(viewer, storyId) {
    const me = audienceService.actingProfile(viewer);
    const story = await Story.findOne({ where: { id: storyId, profileId: me.id } });
    if (!story) throw AppError.notFound(NOT_FOUND);
    await destroyStories([story]);
  },

  /** Deletes the stories that share this memory. */
  async removeForMemory(memoryId) {
    await destroyStories(await Story.findAll({ where: { refMemoryId: memoryId }, attributes: ['id'] }));
  },

  /** Deletes stories whose 24 hours are over, with their images. */
  async removeExpired() {
    await destroyStories(await Story.findAll({ where: { expiresAt: { [Op.lte]: new Date() } }, attributes: ['id'] }));
  },

  async serialize(stories, viewer) {
    const ids = stories.map((s) => s.id);
    const refProfiles = await profileService.findByIds([
      ...new Set(stories.map((s) => s.refProfileId).filter(Boolean)),
    ]);
    const memoryIds = [...new Set(stories.map((s) => s.refMemoryId).filter(Boolean))];
    const [memories, covers, tags, seen, views] = await Promise.all([
      Memory.findAll({ where: { id: { [Op.in]: memoryIds } } }),
      photoService.coversFor(memoryIds),
      tagService.forViewer(viewer, 'story', ids, { spaceIds: stories.map((s) => s.profile.spaceId) }),
      this.seenBy(viewer, ids),
      countBy(StoryView, 'storyId', ids),
    ]);
    const memoryById = new Map(memories.map((m) => [m.id, m]));

    return stories.map((s) => {
      const isMine = audienceService.isMember(viewer, s.profile.spaceId);
      const refProfile = refProfiles.get(s.refProfileId);
      const refMemory = memoryById.get(s.refMemoryId);
      return {
        id: s.id,
        kind: s.kind,
        text: s.text,
        background: s.background,
        visibility: s.visibility,
        createdAt: s.createdAt,
        expiresAt: s.expiresAt,
        photoId: s.photo?.id ?? null,
        refProfile:
          refProfile && audienceService.canSeeProfile(viewer, refProfile)
            ? { ...profileService.toMini(refProfile), bio: refProfile.bio }
            : null,
        refMemory:
          refMemory && audienceService.canSeeMemory(viewer, refMemory, s.profile)
            ? {
                id: refMemory.id,
                title: refMemory.title,
                place: refMemory.place,
                date: refMemory.date,
                coverPhotoId: covers.get(refMemory.id) ?? null,
              }
            : null,
        tags: tags.get(s.id) ?? [],
        seen: isMine || seen.has(s.id),
        isMine,
        // Owners delete it through the space it belongs to.
        spaceId: isMine ? s.profile.spaceId : null,
        // Hidden after a report: only its members still get it.
        hidden: Boolean(s.hiddenAt),
        // Only the owners see how many saw it (never who).
        viewCount: isMine ? (views.get(s.id) ?? 0) : null,
      };
    });
  },
};
