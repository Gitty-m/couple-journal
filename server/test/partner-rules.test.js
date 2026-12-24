import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// What one partner can't do alone to what the other wrote: erase it for good before its 30 days in the trash, delete
// a shared idea, or take a memory out of the journal (a link, or public).
let app, client, a, b, couple;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  a = await client.register('rules-a');
  b = await client.register('rules-b');
  couple = await client.pair(a, b);
  await client.ok(a.cookie, 'PATCH', `/spaces/${couple.id}/profile`, { visibility: 'public' });
});
afterAll(() => app.close());

const at = (path) => `/spaces/${couple.id}${path}`;

test('the partner can move what the other wrote to the trash, but only its writer deletes it for good early', async () => {
  const memory = await client.createMemory(a, couple.id, { title: 'של א' });
  const event = await client.ok(a.cookie, 'POST', at('/events'), { type: 'date', title: 'של א', date: '2026-01-01' });
  for (const [kind, row] of [
    ['memories', memory],
    ['events', event],
  ]) {
    await client.ok(b.cookie, 'DELETE', at(`/${kind}/${row.id}`));
    const early = await client.api(b.cookie, 'DELETE', at(`/trash/${kind}/${row.id}`));
    expect(early.status).toBe(403);
    expect(early.data.error.message).toMatch(/רק מי שכתב/);
    expect((await client.ok(a.cookie, 'GET', at('/trash')))[kind].map((r) => r.id)).toContain(row.id);
    // Its writer can.
    await client.ok(a.cookie, 'DELETE', at(`/trash/${kind}/${row.id}`));
  }
  // And the partner erases their own at once.
  const own = await client.createMemory(b, couple.id, { title: 'של ב' });
  await client.ok(b.cookie, 'DELETE', at(`/memories/${own.id}`));
  await client.ok(b.cookie, 'DELETE', at(`/trash/memories/${own.id}`));
});

test('a photo in the trash is deleted for good early only by whoever uploaded it', async () => {
  const photoIds = [(await client.uploadPhoto(a, couple.id)).id, (await client.uploadPhoto(a, couple.id)).id];
  const memory = await client.createMemory(a, couple.id, { photoIds });
  await client.edit(b, at(`/memories/${memory.id}`), { photoIds: [photoIds[1]] });
  expect((await client.api(b.cookie, 'DELETE', at(`/trash/photos/${photoIds[0]}`))).status).toBe(403);
  expect((await client.api(a.cookie, 'DELETE', at(`/trash/photos/${photoIds[0]}`))).status).toBe(204);
});

test('a shared idea deleted by the partner waits in the trash; only its writer deletes it for good early', async () => {
  const idea = await client.ok(a.cookie, 'POST', at('/ideas'), { category: 'dates', text: 'של א' });
  expect((await client.api(b.cookie, 'DELETE', at(`/ideas/${idea.id}`))).status).toBe(204);
  expect((await client.ok(a.cookie, 'GET', at('/ideas'))).map((i) => i.id)).not.toContain(idea.id);
  const { ideas } = await client.ok(a.cookie, 'GET', at('/trash'));
  expect(ideas.map((i) => i.id)).toEqual([idea.id]);
  expect((await client.api(b.cookie, 'DELETE', at(`/trash/ideas/${idea.id}`))).status).toBe(403);
  expect((await client.api(a.cookie, 'POST', at(`/ideas/${idea.id}/restore`))).status).toBe(200);
  expect((await client.ok(b.cookie, 'GET', at('/ideas'))).map((i) => i.id)).toContain(idea.id);

  await client.ok(a.cookie, 'DELETE', at(`/ideas/${idea.id}`));
  expect((await client.api(a.cookie, 'DELETE', at(`/trash/ideas/${idea.id}`))).status).toBe(204);
  expect((await client.ok(a.cookie, 'GET', at('/trash'))).ideas).toEqual([]);
  expect((await client.api(a.cookie, 'POST', at(`/ideas/${idea.id}/restore`))).status).toBe(404);
});

test("only a memory's writer shares it outside the journal; either can make it private again", async () => {
  const memory = await client.createMemory(a, couple.id, { title: 'רק אני מחליט/ה' });
  for (const visibility of ['link', 'public']) {
    const refused = await client.api(b.cookie, 'PATCH', at(`/memories/${memory.id}/visibility`), { visibility });
    expect(refused.status).toBe(403);
  }
  expect((await client.api(null, 'GET', `/social/memories/${memory.id}`)).status).toBe(404);
  await client.ok(a.cookie, 'PATCH', at(`/memories/${memory.id}/visibility`), { visibility: 'public' });
  await client.ok(b.cookie, 'PATCH', at(`/memories/${memory.id}/visibility`), { visibility: 'private' });
  expect((await client.api(null, 'GET', `/social/memories/${memory.id}`)).status).toBe(404);
});

test("the partner's photos don't leave with a memory: no early delete for good, and no move out, while it holds them", async () => {
  const mine = (await client.uploadPhoto(a, couple.id)).id;
  const theirs = (await client.uploadPhoto(b, couple.id)).id;
  const memory = await client.createMemory(a, couple.id, { photoIds: [mine] });
  await client.edit(b, at(`/memories/${memory.id}`), { photoIds: [mine, theirs] });
  // Taken out again by the writer: it waits in the trash, and still counts.
  await client.edit(a, at(`/memories/${memory.id}`), { photoIds: [mine] });

  const moved = await client.api(a.cookie, 'POST', at(`/memories/${memory.id}/move`), { spaceId: a.spaceId });
  expect(moved.status).toBe(403);
  await client.ok(a.cookie, 'DELETE', at(`/memories/${memory.id}`));
  const early = await client.api(a.cookie, 'DELETE', at(`/trash/memories/${memory.id}`));
  expect(early.status).toBe(403);
  expect(await app.models.Photo.findByPk(theirs)).not.toBeNull();
  // Whoever uploaded it deletes it for good; then the writer may.
  await client.ok(b.cookie, 'DELETE', at(`/trash/photos/${theirs}`));
  await client.ok(a.cookie, 'DELETE', at(`/trash/memories/${memory.id}`));
});

test("only a memory's writer puts a link-only memory in a public story", async () => {
  const memory = await client.createMemory(a, couple.id, { title: 'בקישור בלבד' });
  await client.ok(a.cookie, 'PATCH', at(`/memories/${memory.id}/visibility`), { visibility: 'link' });
  const story = { kind: 'memory', refMemoryId: memory.id, visibility: 'public' };
  expect((await client.api(b.cookie, 'POST', at('/stories'), story)).status).toBe(403);
  expect((await client.api(a.cookie, 'POST', at('/stories'), story)).status).toBe(201);
});
