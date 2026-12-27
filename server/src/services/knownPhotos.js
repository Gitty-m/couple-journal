import { Op } from 'sequelize';
import { Memory, Photo } from '../models/index.js';
import { mapWithConcurrency } from '../utils/concurrency.js';
import { imageService } from './image.service.js';
import { photoStorage } from './photoStorage.service.js';

const READS_AT_ONCE = 4;
/**
 * How far apart the same picture may be, on average, in each color of a dot (of 255). It's made smaller in the browser before
 * it's sent, and not every browser does that alike; what moved between two shots of one second makes more of a difference.
 */
const SAME_PICTURE = 2;
const SAME_SHAPE = 0.02;

const isSamePicture = (a, b) =>
  a.length === b.length && a.reduce((sum, part, i) => sum + Math.abs(part - b[i]), 0) / a.length <= SAME_PICTURE;
const shapeOf = ({ width, height }) => (width && height ? width / height : null);

/** One that can't be read is like no other. */
async function tinyOf(photo) {
  try {
    return await imageService.tiny(await photoStorage.read(photo.id, 'thumb'));
  } catch {
    return null;
  }
}

/**
 * Which of `photos` (with their `takenAt`) are in a memory of this journal already: taken at the same second, and the same
 * picture. Each one there stands for one of them only. Returns their ids.
 */
export async function findKnown(space, photos) {
  const times = [...new Set(photos.map((photo) => photo.takenAt.getTime()))].map((time) => new Date(time));
  if (times.length === 0) return [];
  const there = await Photo.findAll({
    where: { spaceId: space.id, takenAt: { [Op.in]: times } },
    include: [{ model: Memory, required: true, attributes: ['id'] }], // Not in one that is in the trash
  });
  const isAt = (time) => (photo) => photo.takenAt.getTime() === time;
  const asked = photos.filter((photo) => there.some(isAt(photo.takenAt.getTime())));
  const tiny = new Map();
  await mapWithConcurrency([...asked, ...there], READS_AT_ONCE, async (photo) => {
    tiny.set(photo.id, await tinyOf(photo));
  });

  const left = new Set(there);
  const known = [];
  for (const photo of asked) {
    const picture = tiny.get(photo.id);
    const match = [...left].filter(isAt(photo.takenAt.getTime())).find((other) => {
      const [mine, theirs] = [shapeOf(photo), shapeOf(other)];
      if (mine && theirs && Math.abs(mine - theirs) > SAME_SHAPE) return false;
      const theirPicture = tiny.get(other.id);
      return picture && theirPicture && isSamePicture(picture, theirPicture);
    });
    if (!match) continue;
    left.delete(match);
    known.push(photo.id);
  }
  return known;
}
