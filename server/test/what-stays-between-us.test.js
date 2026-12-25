import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// A memory that reaches a wider circle shows it as it is: not what it said and held before, and not what was said about
// it in the smaller one.
let app, client, a, b, stranger, couple;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  a = await client.register('past-a', { name: 'דנה' });
  b = await client.register('past-b', { name: 'עומר' });
  stranger = await client.register('past-c', { name: 'גל' });
  couple = await client.pair(a, b);
});
afterAll(() => app.close());

const memoryPath = (spaceId, id) => `/spaces/${spaceId}/memories/${id}`;
const versionsOf = (user, id) => client.ok(user.cookie, 'GET', `${memoryPath(couple.id, id)}/versions`);
const trashOf = (user, spaceId) => client.ok(user.cookie, 'GET', `/spaces/${spaceId}/trash`);
const setVisibility = (user, id, visibility) =>
  client.ok(user.cookie, 'PATCH', `${memoryPath(couple.id, id)}/visibility`, { visibility });
const comment = (user, spaceId, memoryId, text, parentId) =>
  client.ok(user.cookie, 'POST', `/spaces/${spaceId}/comments`, { memoryId, text, ...(parentId && { parentId }) });
const textsOf = async (user, id) => {
  const threads = await client.ok(user?.cookie ?? null, 'GET', `/social/memories/${id}/comments`);
  return threads.flatMap((t) => [t.text, ...t.replies.map((r) => r.text)]);
};

/** A personal memory of `a` whose words and photo were changed, and that was then shared with `b`. */
async function sharedAfterEdit() {
  const photo = await client.uploadPhoto(a, a.spaceId);
  const memory = await client.createMemory(a, a.spaceId, { title: 'סוד', text: 'לא לספר', photoIds: [photo.id] });
  await client.edit(a, memoryPath(a.spaceId, memory.id), { title: 'סידורים', text: '', photoIds: [] });
  await client.ok(a.cookie, 'POST', `${memoryPath(a.spaceId, memory.id)}/move`, { spaceId: couple.id });
  return { memory, photo };
}

test('sharing a personal memory shows the partner nothing of what was taken out of it before', async () => {
  const { memory, photo } = await sharedAfterEdit();
  expect(await versionsOf(b, memory.id)).toEqual([]);
  expect((await trashOf(b, couple.id)).photos).toEqual([]);
  expect((await client.api(b.cookie, 'GET', `/spaces/${couple.id}/photos/${photo.id}/file`)).status).toBe(404);

  // Its writer still has both, and what is changed from now on is for the two of them
  const [mine] = await versionsOf(a, memory.id);
  expect(mine).toMatchObject({ title: 'סוד', text: 'לא לספר', onlyMe: true });
  const restore = (user, id) =>
    client.api(user.cookie, 'POST', `${memoryPath(couple.id, memory.id)}/versions/${id}/restore`);
  expect((await restore(b, mine.id)).status).toBe(404);
  await client.edit(b, memoryPath(couple.id, memory.id), { title: 'סידורים בעיר' });
  expect(await versionsOf(b, memory.id)).toMatchObject([{ title: 'סידורים', onlyMe: false }]);
  expect((await versionsOf(a, memory.id)).map((v) => v.title)).toEqual(['סידורים', 'סוד']);
});

test('its writer can put the photo back from their own trash, into the memory where it is now', async () => {
  const { memory, photo } = await sharedAfterEdit();
  expect((await trashOf(a, a.spaceId)).photos.map((p) => p.id)).toContain(photo.id);
  await client.ok(a.cookie, 'POST', `/spaces/${a.spaceId}/photos/${photo.id}/restore`);
  const now = await client.ok(b.cookie, 'GET', memoryPath(couple.id, memory.id));
  expect(now.photos).toMatchObject([{ id: photo.id, spaceId: couple.id }]);
  expect((await client.api(b.cookie, 'GET', `/spaces/${couple.id}/photos/${photo.id}/file`)).status).toBe(200);
});

test('what the two wrote while a memory was private stays between them when it is sent as a link', async () => {
  const memory = await client.createMemory(a, couple.id, { title: 'ערב' });
  const first = await comment(b, couple.id, memory.id, 'רק בינינו');
  await setVisibility(a, memory.id, 'link');
  expect(await textsOf(null, memory.id)).toEqual([]);
  expect(await textsOf(b, memory.id)).toEqual(['רק בינינו']);
  expect((await client.ok(null, 'GET', `/social/memories/${memory.id}`)).commentCount).toBe(0);

  // What is written from now on is for whoever sees the memory, except in the thread that was theirs alone
  await comment(a, couple.id, memory.id, 'לכולם');
  await comment(a, couple.id, memory.id, 'תשובה בינינו', first.id);
  await comment(stranger, stranger.spaceId, memory.id, 'יפה!');
  expect(await textsOf(null, memory.id)).toEqual(['לכולם', 'יפה!']);
  expect(await textsOf(a, memory.id)).toEqual(['רק בינינו', 'תשובה בינינו', 'לכולם', 'יפה!']);

  // Nobody outside answers, likes or reports what they can't see
  const at = `/spaces/${stranger.spaceId}/comments`;
  expect(
    (await client.api(stranger.cookie, 'POST', at, { memoryId: memory.id, text: 'מה?', parentId: first.id })).status,
  ).toBe(404);
  expect((await client.api(stranger.cookie, 'POST', `${at}/${first.id}/like`)).status).toBe(404);

  // Private again: the journal counts all of them for its members
  await setVisibility(a, memory.id, 'private');
  expect((await client.ok(a.cookie, 'GET', memoryPath(couple.id, memory.id))).commentCount).toBe(4);
});

test('what was there before the update is sorted by when the memory was shared or opened to others', async () => {
  const { migrator } = await import('../src/db/migrator.js');
  const { MemoryComment, MemoryVersion, Photo, UserMemory } = app.models;
  const { memory, photo } = await sharedAfterEdit();
  await client.edit(b, memoryPath(couple.id, memory.id), { title: 'אחרי השיתוף' });
  const linked = await client.createMemory(a, couple.id, { title: 'בקישור' });
  const early = await comment(b, couple.id, linked.id, 'לפני');
  await setVisibility(a, linked.id, 'link');
  const late = await comment(b, couple.id, linked.id, 'אחרי');
  const visitor = await comment(stranger, stranger.spaceId, linked.id, 'אורח');
  const secondsAgo = (n) => new Date(Date.now() - n * 1000);
  await UserMemory.update({ at: secondsAgo(50) }, { where: { memoryId: [memory.id, linked.id] } });
  await MemoryVersion.update({ replacedAt: secondsAgo(60) }, { where: { memoryId: memory.id, title: 'סוד' } });
  await Photo.update({ removedAt: secondsAgo(60) }, { where: { id: photo.id } });
  await MemoryComment.sequelize.query('UPDATE memory_comments SET created_at = :at WHERE id = :id', {
    replacements: { at: secondsAgo(60), id: early.id },
  });

  // Written by a clock far ahead, it's still the same moment
  await MemoryComment.sequelize.query('UPDATE memory_comments SET created_at = :at WHERE id = :id', {
    replacements: { at: inFarZone(secondsAgo(60)), id: early.id },
  });
  await migrator.down({ to: '0037-what-stays-between-us.js' });
  expect(await photoSpace(photo.id)).toBe(couple.id); // as it was before
  await migrator.up();

  expect(await photoSpace(photo.id)).toBe(a.spaceId);
  expect((await versionsOf(b, memory.id)).map((v) => v.title)).toEqual(['סידורים']);
  expect((await versionsOf(a, memory.id)).map((v) => v.title)).toEqual(['סידורים', 'סוד']);
  expect(await textsOf(null, linked.id)).toEqual(['אחרי', 'אורח']);
  expect([late.id, visitor.id]).toHaveLength(2);
});

/** The same moment, as a clock 14 hours ahead writes it: a later hour, though it's not a later moment. */
function inFarZone(date) {
  const there = new Date(date.getTime() + 14 * 60 * 60 * 1000).toISOString();
  return `${there.slice(0, 10)} ${there.slice(11, 23)} +14:00`;
}

async function photoSpace(id) {
  const [[row]] = await app.models.sequelize.query('SELECT space_id FROM photos WHERE id = :id', {
    replacements: { id },
  });
  return row.space_id;
}
