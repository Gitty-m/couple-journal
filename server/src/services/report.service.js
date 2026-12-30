import { Op } from 'sequelize';
import { Memory, MemoryComment, Photo, Profile, Report, Story, sequelize } from '../models/index.js';
import { PHOTO_ORDER } from '../models/Photo.js';
import { AppError } from '../utils/AppError.js';
import { audienceService } from './audience.service.js';
import { engagementService } from './engagement.service.js';
import { findVisibleMemory } from './visibleMemory.js';
import { photoStorage } from './photoStorage.service.js';
import { PROFILE_INCLUDE, profileService } from './profile.service.js';
import { storyService } from './story.service.js';

const photoIdsOf = async (memoryId) =>
  (await Photo.findAll({ where: { memoryId }, order: PHOTO_ORDER, attributes: ['id'] })).map((p) => p.id);

/**
 * What can be reported, and hidden. `find` gives it with the profile it belongs to, if the viewer may see it (404
 * otherwise). `owner` gives that profile whoever looks. `describe` is what the person who decides needs to see.
 */
const TARGETS = {
  memory: {
    Model: Memory,
    async find(viewer, id) {
      const { memory, owner } = await findVisibleMemory(viewer, id);
      return { row: memory, owner };
    },
    owner: (memory) => profileService.forSpace(memory.spaceId),
    describe: async (memory) => ({
      text: [memory.title, memory.place, memory.text].filter(Boolean).join(' · '),
      path: `/m/${memory.id}`,
      photoIds: await photoIdsOf(memory.id),
    }),
  },
  comment: {
    Model: MemoryComment,
    async find(viewer, id) {
      const comment = await engagementService.visibleComment(viewer, id);
      return { row: comment, owner: comment.author };
    },
    owner: (comment) => profileService.findById(comment.profileId),
    describe: (comment) => ({ text: comment.text, path: `/m/${comment.memoryId}`, photoIds: [] }),
  },
  story: {
    Model: Story,
    async find(viewer, id) {
      const story = await storyService.visible(viewer, id);
      return { row: story, owner: story.profile };
    },
    owner: (story) => profileService.findById(story.profileId),
    describe: async (story) => {
      const photo = await Photo.findOne({ where: { storyId: story.id }, attributes: ['id'] });
      const owner = await profileService.findById(story.profileId);
      return { text: story.text, path: `/u/${owner.handle}`, photoIds: photo ? [photo.id] : [] };
    },
  },
  profile: {
    Model: Profile,
    async find(viewer, id) {
      const profile = await Profile.findByPk(id, { include: PROFILE_INCLUDE });
      if (!profile || !audienceService.canSeeProfile(viewer, profile)) throw AppError.notFound('הפרופיל לא נמצא');
      return { row: profile, owner: profile };
    },
    owner: (profile) => profile,
    describe: (profile) => ({
      text: [profile.displayName, profile.bio].filter(Boolean).join(' · '),
      path: `/u/${profile.handle}`,
      photoIds: profile.avatarPhotoId ? [profile.avatarPhotoId] : [],
    }),
  },
};

async function describe(targetType, row, owner) {
  const { text, path, photoIds } = await TARGETS[targetType].describe(row);
  return {
    targetType,
    targetId: row.id,
    handle: owner.handle,
    text,
    path,
    photoFiles: photoIds.map((id) => photoStorage.pathFor(id)),
  };
}

/** Sets whether the target is hidden, and closes the reports about it that are still in `from`. */
function decide(targetType, targetId, { hiddenAt, from, to }) {
  return sequelize.transaction(async (transaction) => {
    if (hiddenAt !== undefined) {
      // silent: hiding isn't an edit by its owners.
      await TARGETS[targetType].Model.update({ hiddenAt }, { where: { id: targetId }, silent: true, transaction });
    }
    await Report.update(
      { status: to, handledAt: new Date() },
      { where: { targetType, targetId, status: from }, transaction },
    );
  });
}

/**
 * Reports of content in the community. Anyone signed in can report what they see. Only the person who runs the server
 * decides, on that computer (scripts/reports.js): no one is an administrator inside the app, since addresses aren't
 * verified here. What hiding means is in audience.service.js.
 */
export const reportService = {
  /** Reporting the same thing again updates the report (and opens it again if it was left). */
  async report(viewer, { targetType, targetId, reason, note }) {
    const me = audienceService.actingProfile(viewer);
    const { owner } = await TARGETS[targetType].find(viewer, targetId);
    if (audienceService.isMember(viewer, owner.spaceId)) throw AppError.badRequest('אי אפשר לדווח על תוכן שלכם');
    const [report, created] = await Report.findOrCreate({
      where: { reporterProfileId: me.id, targetType, targetId },
      defaults: { reason, note },
    });
    if (!created) await report.update({ reason, note, status: 'open', handledAt: null });
  },

  countOpen() {
    return Report.count({ where: { status: 'open' } });
  },

  /**
   * What is waiting for a decision, oldest first, each with everything said about it. What nobody outside its space can
   * see any more (deleted, over, or made private) isn't anyone's to look at: its reports are closed and counted.
   */
  async waiting() {
    const reports = await Report.findAll({ where: { status: 'open' }, order: [['createdAt', 'ASC']] });
    const byTarget = new Map();
    for (const { targetType, targetId, reason, note } of reports) {
      const key = `${targetType} ${targetId}`;
      if (!byTarget.has(key)) byTarget.set(key, { targetType, targetId, about: [] });
      byTarget.get(key).about.push({ reason, note });
    }
    const items = [];
    let gone = 0;
    for (const { targetType, targetId, about } of byTarget.values()) {
      try {
        const { row, owner } = await TARGETS[targetType].find(audienceService.anonymous(), targetId);
        items.push({ ...(await describe(targetType, row, owner)), reports: about });
      } catch (error) {
        if (!(error instanceof AppError)) throw error;
        await this.leave(targetType, targetId);
        gone += about.length;
      }
    }
    return { items, gone };
  },

  hide(targetType, targetId) {
    return decide(targetType, targetId, { hiddenAt: new Date(), from: 'open', to: 'hidden' });
  },

  leave(targetType, targetId) {
    return decide(targetType, targetId, { from: 'open', to: 'left' });
  },

  /** Everything hidden now, last hidden first. */
  async hidden() {
    const items = [];
    for (const [targetType, { Model, owner }] of Object.entries(TARGETS)) {
      for (const row of await Model.findAll({ where: { hiddenAt: { [Op.ne]: null } } })) {
        const { handle } = await owner(row);
        items.push({ targetType, targetId: row.id, handle, hiddenAt: row.hiddenAt });
      }
    }
    return items.sort((a, b) => b.hiddenAt - a.hiddenAt);
  },

  showAgain(targetType, targetId) {
    return decide(targetType, targetId, { hiddenAt: null, from: 'hidden', to: 'left' });
  },
};
