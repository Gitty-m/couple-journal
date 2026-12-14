import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// Both partners edit the same thing at once: the second to save is told, and nothing is lost on the way.
let app, client, a, b, couple;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  a = await client.register('partner-a');
  b = await client.register('partner-b');
  couple = await client.pair(a, b);
});
afterAll(() => app.close());

const KINDS = [
  ['memories', { title: 'פיקניק', date: '2025-05-01', text: 'היה נהדר' }],
  ['events', { type: 'trip', title: 'צפון', date: '2025-06-01' }],
];

describe.each(KINDS)('%s', (kind, fields) => {
  const path = (id = '') => `/spaces/${couple.id}/${kind}${id && `/${id}`}`;
  const create = () => client.ok(a.cookie, 'POST', path(), fields);
  const save = (user, id, body) => client.api(user.cookie, 'PATCH', path(id), body);
  const stored = async (id) => (await client.ok(a.cookie, 'GET', path())).find((row) => row.id === id);

  test('saving over a version that was changed meanwhile saves nothing, and answers with what is there now', async () => {
    const { id, revision } = await create();
    expect(revision).toBe(1);
    const first = await save(a, id, { title: 'של הראשון', revision });
    expect(first.data).toMatchObject({ title: 'של הראשון', revision: 2 });

    const second = await save(b, id, { title: 'של השני', date: '2025-07-01', revision });
    expect(second.status).toBe(409);
    expect(second.data.error.details.code).toBe('edit_conflict');
    expect(second.data.error.details.current).toMatchObject({ id, title: 'של הראשון', date: fields.date, revision: 2 });
    expect(await stored(id)).toMatchObject({ title: 'של הראשון', date: fields.date, revision: 2 });

    // After looking at it, the second one can still save
    expect((await save(b, id, { title: 'של השני', revision: 2 })).status).toBe(200);
    expect(await stored(id)).toMatchObject({ title: 'של השני', revision: 3 });
  });

  test('at the very same moment too: one is saved, the other is told', async () => {
    const { id, revision } = await create();
    const answers = await Promise.all([a, b, a, b].map((user, i) => save(user, id, { title: `מספר ${i}`, revision })));
    expect(answers.map((answer) => answer.status).sort()).toEqual([200, 409, 409, 409]);
    const { title } = answers.find((answer) => answer.status === 200).data;
    expect(await stored(id)).toMatchObject({ title, revision: 2 });
  });

  test('an app from before the update, which does not say what it edits, overwrites nothing', async () => {
    const { id } = await create();
    for (const revision of [undefined, null, '1', 0]) {
      expect((await save(a, id, { title: 'ישן', revision })).status).toBe(400);
    }
    expect(await stored(id)).toMatchObject({ title: fields.title, revision: 1 });
  });

  test('someone outside the journal learns nothing from it', async () => {
    const { id } = await create();
    const stranger = await client.register(`stranger-${kind}`);
    for (const spaceId of [couple.id, stranger.spaceId]) {
      const answer = await client.api(stranger.cookie, 'PATCH', `/spaces/${spaceId}/${kind}/${id}`, { revision: 7 });
      expect(answer.status).toBe(404);
      expect(JSON.stringify(answer.data)).not.toContain(fields.title);
    }
  });
});

describe('memories', () => {
  const path = (id) => `/spaces/${couple.id}/memories/${id}`;

  test('an edit that was refused touches no photo, and the answer lists the ones there now', async () => {
    const photos = [];
    for (let i = 0; i < 3; i += 1) photos.push((await client.uploadPhoto(a, couple.id)).id);
    const [kept, dropped, late] = photos;
    const memory = await client.createMemory(a, couple.id, { photoIds: [kept, dropped] });
    await client.ok(b.cookie, 'PATCH', path(memory.id), { title: 'אחר', revision: 1 });

    const refused = await client.api(a.cookie, 'PATCH', path(memory.id), { photoIds: [late, kept], revision: 1 });
    expect(refused.status).toBe(409);
    expect(refused.data.error.details.current.photos.map((p) => p.id)).toEqual([kept, dropped]);
    expect(await app.models.Photo.count({ where: { memoryId: memory.id } })).toBe(2);
    expect((await app.models.Photo.findByPk(late)).memoryId).toBeNull();
  });

  test("what isn't an edit of the content doesn't get in the way of one", async () => {
    const memory = await client.createMemory(a, a.spaceId);
    const own = `/spaces/${a.spaceId}/memories/${memory.id}`;
    await client.ok(a.cookie, 'PATCH', `${own}/visibility`, { visibility: 'link' });
    await client.ok(a.cookie, 'DELETE', own);
    await client.ok(a.cookie, 'POST', `${own}/restore`);
    await client.ok(a.cookie, 'POST', `${own}/move`, { spaceId: couple.id });
    const { status } = await client.api(a.cookie, 'PATCH', path(memory.id), { title: 'אחר', revision: 1 });
    expect(status).toBe(200);
  });
});

test('the migration gives what was written before it a first version, and can be undone without touching the rest', async () => {
  const { sequelize } = app.models;
  const { up, down } = await import('../src/db/migrations/0017-revisions.js');
  const context = { queryInterface: sequelize.getQueryInterface(), Sequelize: (await import('sequelize')).Sequelize };
  for (const table of ['memories', 'events']) {
    const rows = async () => (await sequelize.query(`SELECT * FROM ${table} ORDER BY id`))[0];
    const schema = async () =>
      (await sequelize.query(`SELECT name FROM sqlite_master WHERE tbl_name = '${table}' ORDER BY name`))[0];
    const [before, names] = [await rows(), await schema()];
    expect(before.length).toBeGreaterThan(0);
    await down(context);
    expect(await rows()).toEqual(before.map(({ revision: _r, ...row }) => row));
    await up(context);
    expect(await rows()).toEqual(before.map((row) => ({ ...row, revision: 1 })));
    expect(await schema()).toEqual(names);
  }
});
