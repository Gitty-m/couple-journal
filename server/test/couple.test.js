import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient, isoDay } from './helpers/client.js';

let app, client;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
});
afterAll(() => app.close());

describe('what the couple shares', () => {
  test("the inviter's start date wins, and only a missing name is filled in", async () => {
    const a = await client.register('a4', { name: 'דנה', partnerName: 'יואב', relationshipStart: '2020-01-01' });
    const b = await client.register('b4', { partnerName: 'שם אחר', relationshipStart: '2021-01-01' });
    const space = await client.pair(a, b);
    expect(space.relationshipStart).toBe('2020-01-01');
    expect(space.members.find((m) => m.id === a.id).name).toBe('דנה');
    expect(space.members.find((m) => m.id === b.id).name).toBe('יואב');
  });

  test('either partner changes the start date for both; not to a future one', async () => {
    const [a, b] = [await client.register('a5'), await client.register('b5')];
    expect((await client.api(a.cookie, 'PATCH', '/couple', { relationshipStart: '2019-05-05' })).status).toBe(404);

    await client.pair(a, b);
    await client.ok(b.cookie, 'PATCH', '/couple', { relationshipStart: '2019-05-05' });
    const seenByA = (await client.spaces(a)).find((s) => s.type === 'couple');
    expect(seenByA.relationshipStart).toBe('2019-05-05');
    expect((await client.api(a.cookie, 'PATCH', '/couple', { relationshipStart: isoDay(2) })).status).toBe(400);
  });

  test('pairing moves no personal content', async () => {
    const [a, b] = [await client.register('a6'), await client.register('b6')];
    const memory = await client.createMemory(a, a.spaceId);
    const couple = await client.pair(a, b);
    expect(await client.ok(b.cookie, 'GET', `/spaces/${couple.id}/memories`)).toEqual([]);
    const [mine] = await client.ok(a.cookie, 'GET', `/spaces/${a.spaceId}/memories`);
    expect(mine).toMatchObject({ id: memory.id, spaceId: a.spaceId });
  });
});
