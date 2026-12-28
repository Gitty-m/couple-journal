import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import yauzl from 'yauzl';
import { z } from 'zod';
import { AppError } from '../utils/AppError.js';
import { journalKey } from '../utils/journalKey.js';
import { pastIsoDate } from '../validators/common.js';
import { createEventSchema } from '../validators/event.validator.js';
import { createIdeaSchema } from '../validators/idea.validator.js';
import { MAX_IMPORT_PHOTOS, memoryFields } from '../validators/memory.validator.js';
import { uploadPhotoSchema } from '../validators/photo.validator.js';
import { Event, Idea, Memory, Space, User } from '../models/index.js';
import { MEDIA_KINDS } from '../models/MemoryMedia.js';
import { eventService } from './event.service.js';
import { ideaService } from './idea.service.js';
import { memoryService } from './memory.service.js';
import { mediaService, MAX_MEDIA_BYTES, MAX_MEMORY_MEDIA } from './media.service.js';
import { photoService } from './photo.service.js';
import { spaceService } from './space.service.js';

// What an archive may hold before it's even read: a copy of a large journal fits, a "zip bomb" doesn't.
const MAX_ENTRIES = 20_000;
const MAX_DATA_BYTES = 50 * 1024 * 1024;
const MAX_PHOTO_BYTES = 30 * 1024 * 1024;
/** What a file that isn't a usable image is answered with (imageService). Anything else stops the restore. */
const NOT_AN_IMAGE = [400, 415, 422];
const NOT_A_COPY = 'הקובץ הזה הוא לא עותק של היומן. מורידים עותק בהגדרות, ב"עותק וגיבוי"';

/** Who is restoring now: one at a time each, since it reads and stores every photo. */
const running = new Set();

/** data.json as the export writes it (dataExport.service). Each item is checked again by the rules of its own kind. */
const archiveSchema = z.object({
  journals: z
    .array(
      z.object({
        type: z.enum(['personal', 'couple']),
        // Copies from before Dec 2026 don't say which journal it was
        key: z.string().max(64).nullable().catch(null).default(null),
        members: z.array(z.string().max(100)).max(10).catch([]).default([]),
        relationshipStart: pastIsoDate.nullable().catch(null).default(null),
        memories: z.array(z.unknown()).default([]),
        events: z.array(z.unknown()).default([]),
        ideas: z.array(z.unknown()).default([]),
      }),
    )
    .max(10),
});
const memorySchema = z.object({
  ...memoryFields,
  photos: z
    .array(z.object({ file: z.string().max(300).nullable() }).passthrough())
    .max(MAX_IMPORT_PHOTOS)
    .default([]),
  media: z
    .array(z.object({ file: z.string().max(300).nullable(), kind: z.enum(MEDIA_KINDS) }))
    .max(MAX_MEMORY_MEDIA)
    .default([]),
});

const open = (file) =>
  new Promise((resolve, reject) =>
    yauzl.open(file, { lazyEntries: true, validateEntrySizes: true, autoClose: false }, (err, zip) =>
      err ? reject(AppError.badRequest(NOT_A_COPY)) : resolve(zip),
    ),
  );

/** Every file in the archive by its name, without reading any. */
function entriesOf(zip) {
  return new Promise((resolve, reject) => {
    const entries = new Map();
    zip.on('entry', (entry) => {
      if (entries.size >= MAX_ENTRIES) return reject(AppError.badRequest('בקובץ יש יותר מדי קבצים'));
      entries.set(entry.fileName, entry);
      zip.readEntry();
    });
    zip.on('end', () => resolve(entries));
    zip.on('error', () => reject(AppError.badRequest(NOT_A_COPY)));
    zip.readEntry();
  });
}

function read(zip, entry, max) {
  if (!entry || entry.uncompressedSize > max) return Promise.resolve(null);
  return new Promise((resolve) => {
    zip.openReadStream(entry, (err, stream) => {
      if (err) return resolve(null);
      const chunks = [];
      let size = 0;
      stream.on('data', (chunk) => {
        size += chunk.length;
        if (size > max) stream.destroy();
        else chunks.push(chunk);
      });
      stream.on('end', () => resolve(Buffer.concat(chunks)));
      stream.on('error', () => resolve(null));
      stream.on('close', () => size > max && resolve(null));
    });
  });
}

const sameText = (a, b) => (a ?? '').trim() === (b ?? '').trim();
/**
 * Whether the journal had this item before the restore, by `keys`. Each one there answers for one item of the copy
 * only, so two of the same name and date in the copy come back as two (the import names many alike).
 */
function takeMatch(list, item, keys) {
  const index = list.findIndex((there) => keys.every((key) => sameText(there[key], item[key])));
  if (index === -1) return false;
  list.splice(index, 1);
  return true;
}

const COPIED_META = Object.entries(uploadPhotoSchema.omit({ uploadKey: true }).shape);
/** What the copy says of a photo. Each detail by itself: one that can't be read doesn't take the others with it. */
const metaOf = (photo) => Object.fromEntries(COPIED_META.map(([key, rule]) => [key, rule.safeParse(photo[key]).data]));

/** The photos of one memory, stored in `space`: their new ids. One that isn't a whole image is counted as missing. */
async function photosOf({ zip, entries }, photos, space, userId, counts) {
  const ids = [];
  for (const photo of photos) {
    const image = photo.file && (await read(zip, entries.get(photo.file), MAX_PHOTO_BYTES));
    try {
      if (!image) throw AppError.badRequest('missing');
      ids.push((await photoService.create(space, userId, image, metaOf(photo))).id);
      counts.photos += 1;
    } catch (err) {
      if (!NOT_AN_IMAGE.includes(err.status)) throw err; // no room left, or worse: stop here
      counts.missingPhotos += 1;
    }
  }
  return ids;
}

/** The recordings and videos of one memory, stored in `space`: their new ids. Each goes through a file of its own. */
async function mediaOf({ zip, entries }, media, space, userId, counts) {
  const ids = [];
  for (const item of media) {
    const content = item.file && (await read(zip, entries.get(item.file), MAX_MEDIA_BYTES[item.kind]));
    const file = content && path.join(os.tmpdir(), `restore-${randomUUID()}`);
    try {
      if (!content) throw AppError.badRequest('missing');
      await fs.writeFile(file, content);
      ids.push((await mediaService.create(space, userId, { file, size: content.length, kind: item.kind })).id);
      counts.media += 1;
    } catch (err) {
      if (!NOT_AN_IMAGE.includes(err.status)) throw err;
      counts.missingMedia += 1;
    } finally {
      if (file) await fs.rm(file, { force: true });
    }
  }
  return ids;
}

/**
 * One kind of item of a journal into `space`: each checked by the rules of its kind, and left out when the journal
 * had one with the same `keys` before the restore (`there`, used up as it matches). Those that also have the same `first`
 * keys are matched before the others, so of two alike it's the right one that is missing. `add` stores one.
 */
async function restoreItems(items, { schema, there, keys, first = keys, add }, counts, kind) {
  const parsed = items.map((raw) => schema.safeParse(raw)).filter((item) => item.success);
  counts.skipped += items.length - parsed.length;
  const left = parsed.map(({ data }) => data).filter((item) => !takeMatch(there, item, first));
  const missing = first === keys ? left : left.filter((item) => !takeMatch(there, item, keys));
  counts.alreadyThere += parsed.length - missing.length;
  for (const item of missing) {
    await add(item);
    counts[kind] += 1;
  }
}

/** One journal of the archive into one of the user's journals. What is there already (same name and date) stays as it is. */
async function restoreJournal(archive, journal, { space, userId }, counts) {
  const where = { where: { spaceId: space.id } };
  const [memories, events, ideas] = await Promise.all([
    Memory.findAll({ ...where, attributes: ['title', 'date'] }),
    Event.findAll({ ...where, attributes: ['title', 'date', 'time', 'endDate'] }),
    Idea.findAll({ ...where, attributes: ['category', 'text'] }),
  ]);
  const addMemory = async ({ photos, media, ...memory }) => {
    const photoIds = await photosOf(archive, photos, space, userId, counts);
    const mediaIds = await mediaOf(archive, media, space, userId, counts);
    await memoryService.create(space, userId, { ...memory, photoIds, mediaIds });
  };
  const byTitle = ['title', 'date'];
  await restoreItems(
    journal.memories,
    { schema: memorySchema, there: memories, keys: byTitle, add: addMemory },
    counts,
    'memories',
  );
  const addEvent = (event) => eventService.create(space, userId, event);
  await restoreItems(
    journal.events,
    { schema: createEventSchema, there: events, keys: byTitle, first: [...byTitle, 'time', 'endDate'], add: addEvent },
    counts,
    'events',
  );
  const addIdea = (idea) => ideaService.create(space, userId, idea);
  const byText = ['category', 'text'];
  await restoreItems(
    journal.ideas,
    { schema: createIdeaSchema, there: ideas, keys: byText, add: addIdea },
    counts,
    'ideas',
  );
}

/** The date the couple got together comes back too, where there is none now. */
async function restoreStart({ relationshipStart }, space, userId) {
  if (!relationshipStart) return;
  const none = { relationshipStart: null };
  if (space.type === 'couple') await Space.update({ relationshipStart }, { where: { id: space.id, ...none } });
  else await User.update({ relationshipStart }, { where: { id: userId, ...none } });
}

/**
 * Each journal of the archive into the user's journal of its kind. A shared one goes by itself only into the very same
 * shared journal: one from an earlier relationship, or whose copy doesn't say, is never put before the partner of now
 * without asking. Those are answered in `waiting` ({ members, memories }), and `coupleInto` ('personal' or 'couple'),
 * the user's answer, brings them there, and only them.
 */
async function restoreAll(archive, journals, { userId, coupleInto }, counts) {
  const spaces = await spaceService.listForUser(userId);
  const mine = (type) => spaces.find((space) => space.type === type);
  const couple = mine('couple');
  const isSame = (journal) => Boolean(couple) && journal.key === journalKey(couple.id);
  const waiting = [];
  for (const journal of journals) {
    const isShared = journal.type === 'couple';
    if (coupleInto && !isShared) continue;
    const target = isShared && !isSame(journal) ? coupleInto && mine(coupleInto) : mine(journal.type);
    if (!target) {
      waiting.push({ members: journal.members, memories: journal.memories.length });
      continue;
    }
    const space = await spaceService.getForMember(userId, target.id);
    await restoreJournal(archive, journal, { space, userId }, counts);
    if (journal.type === target.type) await restoreStart(journal, space, userId);
  }
  return { waiting, noCouple: waiting.length > 0 && !couple };
}

/**
 * Brings back what a copy of the journals holds (the zip from "עותק וגיבוי"): each journal into the user's own
 * journal of the same kind, everything private and written by them. What is already there stays, so restoring twice
 * adds nothing. A shared journal that isn't the one of now waits for the user's word (`waiting`, restoreAll).
 */
export const restoreService = {
  async restore(user, file, { coupleInto = null } = {}) {
    if (running.has(user.id)) throw AppError.conflict('שחזור כבר רץ. אפשר לחכות שיסתיים');
    running.add(user.id);
    let zip;
    try {
      zip = await open(file);
      const entries = await entriesOf(zip);
      const json = await read(zip, entries.get('data.json'), MAX_DATA_BYTES);
      let data;
      try {
        data = archiveSchema.parse(JSON.parse(json?.toString('utf8') ?? 'null'));
      } catch {
        throw AppError.badRequest(NOT_A_COPY);
      }
      const counts = {
        memories: 0,
        photos: 0,
        media: 0,
        events: 0,
        ideas: 0,
        alreadyThere: 0,
        skipped: 0,
        missingPhotos: 0,
        missingMedia: 0,
      };
      let left = { waiting: [], noCouple: false };
      let full = false;
      try {
        left = await restoreAll({ zip, entries }, data.journals, { userId: user.id, coupleInto }, counts);
      } catch (err) {
        // No more room for photos: what came back so far stays, and the answer says it stopped
        if (![413, 507].includes(err.status)) throw err;
        full = true;
      }
      return { ...counts, ...left, full };
    } finally {
      zip?.close();
      running.delete(user.id);
    }
  },
};
