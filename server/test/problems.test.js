import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// Writing about a problem with the app: only what was shown to whoever wrote is kept, and only the person who runs the
// server reads it.
let app, client;
const send = (body, address = '10.0.0.1') =>
  createClient(app.baseUrl, { headers: { 'x-forwarded-for': address } }).api(null, 'POST', '/problems', body);

beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
});
afterAll(() => app.close());
beforeEach(() => app.models.Problem.destroy({ where: {} }));

/** Runs the owner's tool with these lines typed into it. */
const read = (...lines) =>
  new Promise((resolve) => {
    const child = spawn(process.execPath, ['scripts/reports.js'], {
      cwd: fileURLToPath(new URL('..', import.meta.url)),
    });
    let output = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => (output += chunk));
    child.on('close', () => resolve(output));
    child.stdin.end(lines.map((line) => `${line}\n`).join(''));
  });

test('anyone can write, signed in or not, and it keeps what was sent and nothing else', async () => {
  const details = { version: 'abc123', page: '/memories/…' };
  expect((await send({ text: ' הכפתור לא עובד ', details })).status).toBe(204);
  expect((await send({ text: 'בלי פרטים' })).status).toBe(204);
  const rows = await app.models.Problem.findAll({ order: [['createdAt', 'ASC']] });
  expect(rows.map((row) => row.toJSON())).toEqual([
    { id: expect.any(String), createdAt: expect.any(Date), text: 'הכפתור לא עובד', details },
    { id: expect.any(String), createdAt: expect.any(Date), text: 'בלי פרטים', details: {} },
  ]);
});

test('without words, or with a detail that is not one of those shown, nothing is kept', async () => {
  for (const body of [
    {},
    { text: '   ' },
    { text: 'א'.repeat(1001) },
    { text: 'תקלה', details: { email: 'someone' } },
    { text: 'תקלה', details: { page: 'א'.repeat(121) } },
  ])
    expect((await send(body, '10.0.0.2')).status).toBe(400);
  expect(await app.models.Problem.count()).toBe(0);
});

test('an unexpected error has an id in the answer, and the same one in the log', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const fails = vi.spyOn(app.models.Problem, 'create').mockRejectedValue(new Error('disk'));
  const { status, data } = await send({ text: 'תקלה' }, '10.0.0.3');
  expect(status).toBe(500);
  expect(data.error.id).toMatch(/^[0-9a-f]{8}$/);
  expect(log).toHaveBeenCalledWith(`Error ${data.error.id}:`, expect.any(Error));
  fails.mockRestore();
  log.mockRestore();
  // An expected refusal has none
  expect((await client.api(null, 'GET', '/users/me')).data.error).not.toHaveProperty('id');
});

test('the owner reads them, and deletes those that were dealt with', async () => {
  await send({ text: 'ראשונה\u001b[2J\u202e', details: { error: 'a1b2c3d4', browser: 'Safari 19, iPhone' } });
  await send({ text: 'שנייה' });
  const output = await read('d', '');
  expect(output).toContain('2 problems were written about.');
  expect(output).toContain('ראשונה');
  expect(output).toMatch(/Error: +a1b2c3d4/);
  expect(output).toContain('Safari 19, iPhone');
  expect(output).not.toMatch(/\u001b|\u202e/); // eslint-disable-line no-control-regex
  expect(output).toContain('No reports are waiting.');
  expect((await app.models.Problem.findAll()).map((row) => row.text)).toEqual(['שנייה']);
});

test('too many from one address have to wait, and others do not', async () => {
  const answers = [];
  for (let i = 0; i < 11; i += 1) answers.push((await send({ text: `מספר ${i}` }, '10.0.0.4')).status);
  expect(answers).toEqual([...Array(10).fill(204), 429]);
  expect((await send({ text: 'ממקום אחר' }, '10.0.0.5')).status).toBe(204);
});

test('the migration can be reverted and run again', async () => {
  const { sequelize } = app.models;
  const { up, down } = await import('../src/db/migrations/0022-problems.js');
  const context = { queryInterface: sequelize.getQueryInterface(), Sequelize: (await import('sequelize')).Sequelize };
  const schema = async () => (await sequelize.query('SELECT name, sql FROM sqlite_master ORDER BY name'))[0];
  const before = await schema();
  await down(context);
  expect((await schema()).some(({ name }) => name === 'problems')).toBe(false);
  await up(context);
  expect(await schema()).toEqual(before);
});
