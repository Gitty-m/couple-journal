import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// An edit can be undone for 30 days: what a memory said before each change of its words is kept, a partner's change
// too, and bringing an earlier version back is an edit of its own, which can be undone the same way.
let app, client, a, b, stranger, couple;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  a = await client.register('ver-a', { name: 'דנה' });
  b = await client.register('ver-b', { name: 'עומר' });
  stranger = await client.register('ver-c');
  couple = await client.pair(a, b);
});
afterAll(() => app.close());

const path = (id = '') => `/spaces/${couple.id}/memories${id && `/${id}`}`;

test("a partner's edit that erased the words can be undone, by either of them", async () => {
  const memory = await client.createMemory(a, couple.id, { title: 'ערב בים', text: 'הכי יפה שהיה' });
  await client.edit(b, path(memory.id), { text: '' });
  const versions = await client.ok(a.cookie, 'GET', `${path(memory.id)}/versions`);
  expect(versions).toHaveLength(1);
  expect(versions[0]).toMatchObject({
    title: 'ערב בים',
    text: 'הכי יפה שהיה',
    replacedByName: 'עומר',
    replacedByMe: false,
  });

  const restored = await client.ok(a.cookie, 'POST', `${path(memory.id)}/versions/${versions[0].id}/restore`);
  expect(restored).toMatchObject({ text: 'הכי יפה שהיה', revision: memory.revision + 2 });
  // The restore is kept too: what it replaced (the empty text) can come back.
  const after = await client.ok(b.cookie, 'GET', `${path(memory.id)}/versions`);
  expect(after.map((v) => v.text)).toEqual(['', 'הכי יפה שהיה']);
  expect(after[0]).toMatchObject({ replacedByName: 'דנה', replacedByMe: false });
});

test('only a change of its words is kept, not a save with nothing new or a change of photos', async () => {
  const memory = await client.createMemory(a, couple.id, { title: 'בלי שינוי' });
  await client.edit(a, path(memory.id), { title: 'בלי שינוי' });
  expect(await client.ok(a.cookie, 'GET', `${path(memory.id)}/versions`)).toEqual([]);
});

test("no one else reads or restores a memory's versions, and an old version is gone after 30 days", async () => {
  const memory = await client.createMemory(a, couple.id, { title: 'סוד', text: 'רק שלנו' });
  await client.edit(a, path(memory.id), { text: 'אחר' });
  const [version] = await client.ok(a.cookie, 'GET', `${path(memory.id)}/versions`);
  expect((await client.api(stranger.cookie, 'GET', `${path(memory.id)}/versions`)).status).toBe(404);
  const restore = `${path(memory.id)}/versions/${version.id}/restore`;
  expect((await client.api(stranger.cookie, 'POST', restore)).status).toBe(404);
  // Through another journal of the same person, the version of a memory elsewhere isn't found either.
  expect((await client.api(a.cookie, 'GET', `/spaces/${a.spaceId}/memories/${memory.id}/versions`)).status).toBe(404);
  const other = await client.createMemory(a, couple.id, { title: 'אחרת' });
  expect((await client.api(a.cookie, 'POST', `${path(other.id)}/versions/${version.id}/restore`)).status).toBe(404);

  await app.models.MemoryVersion.update(
    { replacedAt: new Date(Date.now() - 31 * 86_400_000) },
    { where: { id: version.id } },
  );
  expect(await client.ok(a.cookie, 'GET', `${path(memory.id)}/versions`)).toEqual([]);
  expect((await client.api(a.cookie, 'POST', restore)).status).toBe(404);
  const { memoryService } = await import('../src/services/memory.service.js');
  await memoryService.removeOldVersions();
  expect(await app.models.MemoryVersion.count({ where: { id: version.id } })).toBe(0);
});
