import fs from 'node:fs/promises';
import yazl from 'yazl';
import { COUPLE_QUESTIONS } from '../data/coupleQuestions.js';
import { CoupleAnswer, Event, Idea, Memory, MemoryMedia, Photo } from '../models/index.js';
import { journalKey } from '../utils/journalKey.js';
import { MEDIA_EXTENSIONS } from '../utils/mediaType.js';
import { PHOTO_ORDER } from '../models/Photo.js';
import { AppError } from '../utils/AppError.js';
import { exportPage } from './dataExport.page.js';
import { photoStorage } from './photoStorage.service.js';
import { spaceService } from './space.service.js';

const MAX_NAME_LENGTH = 60;

/** Who has an export on its way now: one at a time, since each reads every photo of two journals. */
const running = new Set();

/** A title as the name of a folder, on any computer. */
const folderName = (title) =>
  title
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f<>:"/\\|?*\u200e\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME_LENGTH)
    .replace(/[. ]+$/, '');

const exists = (file) =>
  fs.access(file).then(
    () => true,
    () => false,
  );

/** What to say about each kind of content. Ids, and anything about what others did, stay out. */
const eventOf = (event, writtenBy) => {
  const { title, type, date, time, endDate, yearly, calendar, afterSunset, repeat, repeatUntil, notes } = event;
  return { title, type, date, time, endDate, yearly, calendar, afterSunset, repeat, repeatUntil, notes, writtenBy };
};
const ideaOf = ({ category, text }, writtenBy) => ({ category, text, writtenBy });
const memoryOf = ({ title, date, mood, text, place, visibility, createdAt }, writtenBy, photos, media) => {
  return { title, date, mood, text, place, visibility, writtenBy, createdAt, photos, media };
};

/** A voice recording or a video in the archive, as its file there and what it is. */
async function mediaOf({ id, kind }, file, files) {
  const path = photoStorage.mediaPathFor(id);
  const isThere = await exists(path);
  if (isThere) files.push({ path, file });
  return { file: isThere ? file : null, kind };
}

/** Where this photo goes in the archive, and what is known about it. `file` is null when it's gone from the disk. */
async function photoOf({ id, takenAt, takenOn, latitude, longitude, width, height }, file, files) {
  const path = photoStorage.pathFor(id);
  const isThere = await exists(path);
  if (isThere) files.push({ path, file });
  return { file: isThere ? file : null, takenAt, takenOn, latitude, longitude, width, height };
}

/** The days this user answered the question of the day. The partner's answer is there when both did, as on the screen. */
async function questionsOf(spaceId, userId, nameOf) {
  const answers = await CoupleAnswer.findAll({ where: { spaceId }, order: [['day', 'DESC']] });
  const byDay = new Map();
  for (const answer of answers) byDay.set(answer.day, [...(byDay.get(answer.day) ?? []), answer]);
  return [...byDay.entries()]
    .filter(([, both]) => both.some((answer) => answer.userId === userId))
    .map(([day, both]) => ({
      day,
      question: COUPLE_QUESTIONS[both[0].question],
      answers: both.map((a) => ({ text: a.text, writtenBy: nameOf.get(a.userId) ?? null })),
    }));
}

/** Everything of one journal, as `userId` sees it. Its photos are added to `files`, each with a name of its own. */
async function journalOf({ id: spaceId, type, members, relationshipStart }, userId, { files, usedFolders }) {
  const nameOf = new Map(members.map((member) => [member.id, member.name || null]));
  const byDate = [
    ['date', 'DESC'],
    ['createdAt', 'DESC'],
  ];
  const [memories, events, ideas] = await Promise.all([
    Memory.findAll({
      where: { spaceId },
      include: [
        { model: Photo, as: 'photos' },
        { model: MemoryMedia, as: 'media', separate: true, order: [['position', 'ASC']] },
      ],
      order: [...byDate, ['id', 'DESC'], ...PHOTO_ORDER.map((by) => [{ model: Photo, as: 'photos' }, ...by])],
    }),
    Event.findAll({ where: { spaceId }, order: [byDate[0], ['time', 'ASC'], byDate[1]] }),
    Idea.findAll({ where: { spaceId }, order: [['createdAt', 'DESC']] }),
  ]);

  const exported = [];
  for (const memory of memories) {
    const name = `${memory.date} ${folderName(memory.title)}`.trim();
    let folder = name;
    for (let n = 2; usedFolders.has(folder.toLowerCase()); n += 1) folder = `${name} (${n})`;
    usedFolders.add(folder.toLowerCase());
    const photos = [];
    for (const [i, photo] of memory.photos.entries())
      photos.push(await photoOf(photo, `photos/${folder}/${String(i + 1).padStart(2, '0')}.jpg`, files));
    const media = [];
    for (const [i, row] of memory.media.entries()) {
      const name = `media/${folder}/${String(i + 1).padStart(2, '0')}.${MEDIA_EXTENSIONS[row.mime] ?? 'bin'}`;
      media.push(await mediaOf(row, name, files));
    }
    exported.push(memoryOf(memory, nameOf.get(memory.createdBy) ?? null, photos, media));
  }
  return {
    type,
    key: journalKey(spaceId),
    members: members.map((member) => member.name).filter(Boolean),
    relationshipStart,
    memories: exported,
    events: events.map((event) => eventOf(event, nameOf.get(event.createdBy) ?? null)),
    ideas: ideas.map((idea) => ideaOf(idea, nameOf.get(idea.createdBy) ?? null)),
    questions: type === 'couple' ? await questionsOf(spaceId, userId, nameOf) : [],
  };
}

async function gather(user) {
  const files = [];
  const usedFolders = new Set();
  const journals = [];
  const spaces = [...(await spaceService.listForUser(user.id)), ...(await spaceService.listRecentlyEnded(user.id))];
  for (const space of spaces) journals.push(await journalOf(space, user.id, { files, usedFolders }));
  const photos = journals.flatMap((journal) => journal.memories.flatMap((memory) => memory.photos));
  const data = {
    exportedAt: new Date().toISOString(),
    account: { name: user.name, email: user.email },
    journals,
    missingPhotos: photos.filter((photo) => !photo.file).length,
  };
  return { data, files };
}

/**
 * A copy of everything a user has in their journals: their personal one, and the couple's while they're connected and
 * for COPY_DAYS days after they disconnect.
 */
export const dataExportService = {
  /** What an export would hold now. */
  async summary(user) {
    const ended = await spaceService.listRecentlyEnded(user.id);
    const spaceId = [...(await spaceService.activeIdsOf(user.id)), ...ended.map((space) => space.id)];
    const [memories, events, ideas] = await Promise.all(
      [Memory, Event, Idea].map((model) => model.count({ where: { spaceId } })),
    );
    const inMemories = { include: { model: Memory, required: true, attributes: [] }, where: { spaceId } };
    const [photos, photoBytes, media, mediaBytes] = await Promise.all([
      Photo.count(inMemories),
      Photo.sum('Photo.bytes', inMemories),
      MemoryMedia.count(inMemories),
      MemoryMedia.sum('MemoryMedia.bytes', inMemories),
    ]);
    return { memories, photos, media, events, ideas, bytes: (photoBytes ?? 0) + (mediaBytes ?? 0) };
  },

  /**
   * The ZIP as a stream, made as it's read: a page to open, the same as data (data.json), and the photos as they are
   * stored. `done` must be called when it was sent, or given up on.
   */
  async create(user) {
    if (running.has(user.id)) throw AppError.conflict('כבר מכינים לך עותק. אפשר לבקש עוד אחד כשהוא יסתיים');
    running.add(user.id);
    const done = () => running.delete(user.id);
    try {
      const { data, files } = await gather(user);
      const zip = new yazl.ZipFile();
      zip.addBuffer(Buffer.from(exportPage(data)), 'index.html');
      zip.addBuffer(Buffer.from(JSON.stringify(data, null, 2)), 'data.json');
      for (const { path, file } of files) zip.addFile(path, file, { compress: false }); // JPEGs are compressed already
      zip.on('error', (err) => zip.outputStream.destroy(err)); // A photo that was deleted in the middle
      zip.end();
      return { stream: zip.outputStream, done };
    } catch (err) {
      done();
      throw err;
    }
  },
};
