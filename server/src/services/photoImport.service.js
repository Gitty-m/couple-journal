import { Memory, sequelize } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { mapWithConcurrency } from '../utils/concurrency.js';
import { aiDescriber } from './aiDescriber.service.js';
import { geocodingService } from './geocoding.service.js';
import { findKnown } from './knownPhotos.js';
import { photoService } from './photo.service.js';
import { photoStorage } from './photoStorage.service.js';
import { centerOf, mergeSessions, samplePhotos, splitIntoSessions } from './photoMoments.js';

/** Photos Claude sees per moment, and how many moments are described at the same time. */
const AI_PHOTOS_PER_MOMENT = 3;
const AI_CONCURRENCY = 3;
const DEFAULT_MOOD = '❤️';

/** A title from the place alone, for when AI is off or didn't answer. */
function fallbackDescription({ place, date, endDate }) {
  let title = 'רגע ביחד';
  if (place) title = endDate !== date ? `טיול ב${place}` : `יום ב${place}`;
  return { title, text: '', mood: DEFAULT_MOOD };
}

/** The only way photos reach the AI service: called only when the user chose it for this import. */
async function describeWithAi(moment) {
  const previews = await Promise.all(
    samplePhotos(moment.photos, AI_PHOTOS_PER_MOMENT).map((photo) => photoStorage.read(photo.id, 'thumb')),
  );
  const facts = { date: moment.date, endDate: moment.endDate, place: moment.place, photoCount: moment.photos.length };
  return (await aiDescriber.describeMoment(facts, previews)) ?? fallbackDescription(moment);
}

/**
 * Builds a retroactive journal from uploaded photos: groups them into moments by when and where they were taken,
 * names the places, and suggests a memory for each moment. Nothing is saved until the user approves (save).
 */
export const photoImportService = {
  /**
   * `knownPhotoIds`: those that are in the journal already, in no moment. `useAi`: the user's choice. Without it nothing leaves the server, and titles come from the place.
   */
  async plan(space, userId, { photoIds, useAi }) {
    const photos = await photoService.findStaged(space, userId, photoIds);
    const allDated = photos.filter((p) => p.takenAt && p.takenOn);
    const undatedPhotoIds = photos.filter((p) => !allDated.includes(p)).map((p) => p.id);
    // Chosen again, or imported by the partner already: a second time they'd make the same memories twice
    const knownPhotoIds = await findKnown(space, allDated);
    const dated = allDated.filter((p) => !knownPhotoIds.includes(p.id));

    const sessions = splitIntoSessions(dated);
    await Promise.all(
      sessions.map(async (session) => {
        const center = centerOf(session.photos);
        session.place = center ? await geocodingService.placeName(center.latitude, center.longitude) : null;
      }),
    );

    const moments = mergeSessions(sessions).map((m) => ({
      photos: m.photos,
      place: m.place,
      date: m.photos[0].takenOn,
      endDate: m.photos.at(-1).takenOn,
    }));
    const aiEnabled = useAi && aiDescriber.isEnabled();
    const descriptions = aiEnabled
      ? await mapWithConcurrency(moments, AI_CONCURRENCY, describeWithAi)
      : moments.map(fallbackDescription);

    return {
      aiEnabled,
      undatedPhotoIds,
      knownPhotoIds,
      moments: moments.map((m, i) => ({
        date: m.date,
        endDate: m.endDate,
        place: m.place,
        ...descriptions[i],
        photoIds: m.photos.map((p) => p.id),
      })),
    };
  },

  /** Saves the approved moments as memories with their photos, and deletes the photos left out. */
  async save(space, userId, { moments, discardPhotoIds }) {
    const usedIds = moments.flatMap((m) => m.photoIds);
    if (new Set(usedIds).size !== usedIds.length) throw AppError.badRequest('אותה תמונה הופיעה בשני רגעים');

    const memoryIds = await sequelize.transaction(async (transaction) => {
      const staged = await photoService.findStaged(space, userId, usedIds, { transaction });
      if (staged.length !== usedIds.length) throw AppError.badRequest('חלק מהתמונות כבר לא זמינות, נסו לייבא שוב');

      const ids = [];
      for (const { photoIds, ...fields } of moments) {
        const memory = await Memory.create({ ...fields, spaceId: space.id, createdBy: userId }, { transaction });
        // In the order they were taken.
        const photos = staged.filter((photo) => photoIds.includes(photo.id));
        for (const [position, photo] of photos.entries()) {
          await photo.update({ memoryId: memory.id, position }, { transaction });
        }
        ids.push(memory.id);
      }
      return ids;
    });

    await photoService.removeStaged(space, userId, discardPhotoIds);
    return { created: memoryIds.length, memoryIds };
  },
};
