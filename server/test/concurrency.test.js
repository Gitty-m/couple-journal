import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// People save at the same moment. SQLite lets one write at a time, so the others have to wait their turn, not fail.
let app, client;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
});
afterAll(() => app.close());

test('many things saved at the same moment are all saved', async () => {
  const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const people = await Promise.all(names.map((name) => client.register(name)));

  // Pairing reads and then writes in one transaction, while the others write in the middle.
  const pairs = [0, 2, 4, 6].map((i) => client.pair(people[i], people[i + 1]));
  const memories = people.flatMap((p) =>
    Array.from({ length: 6 }, (_, i) => client.createMemory(p, p.spaceId, { title: `חוויה ${i}` })),
  );
  const imports = people.slice(0, 4).map((p) => client.createMemoryWithPhoto(p, p.spaceId));
  await Promise.all([...pairs, ...memories, ...imports]);

  const { Space, Memory } = app.models;
  expect(await Space.count({ where: { type: 'couple' } })).toBe(4);
  expect(await Memory.count()).toBe(8 * 6 + 4);
});

test('likes, follows and blocks at the same moment are all kept, each once', async () => {
  const names = ['star', 'fan1', 'fan2', 'fan3', 'fan4', 'fan5'];
  const people = await Promise.all(names.map((name) => client.register(name)));
  const profiles = await Promise.all(
    people.map((p) => client.ok(p.cookie, 'PATCH', `/spaces/${p.spaceId}/profile`, { visibility: 'public' })),
  );
  const [star, ...fans] = people;
  const memory = await client.createMemory(star, star.spaceId);
  await client.ok(star.cookie, 'PATCH', `/spaces/${star.spaceId}/memories/${memory.id}/visibility`, {
    visibility: 'public',
  });

  await Promise.all(
    fans.flatMap((fan) => [
      client.ok(fan.cookie, 'POST', `/spaces/${fan.spaceId}/likes/${memory.id}`),
      client.ok(fan.cookie, 'POST', `/spaces/${fan.spaceId}/likes/${memory.id}`), // A double tap
      client.ok(fan.cookie, 'POST', `/spaces/${fan.spaceId}/follows/${profiles[0].id}`),
      client.createMemory(fan, fan.spaceId),
    ]),
  );
  const { MemoryLike, Follow, Block } = app.models;
  expect(await MemoryLike.count()).toBe(5);
  expect(await Follow.count()).toBe(5);

  // Blocking finds or creates inside a transaction of its own, and ends the follow.
  await Promise.all(
    fans.map((fan) => client.ok(fan.cookie, 'POST', `/spaces/${fan.spaceId}/blocks/${profiles[0].id}`)),
  );
  expect(await Block.count()).toBe(5);
  expect(await Follow.count()).toBe(0);
});
