import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// The question of the day: both answer, and each sees the other's answer only after answering too.
let app, client, a, b, couple, questionService;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  ({ questionService } = await import('../src/services/question.service.js'));
  a = await client.register('q-a', { name: 'נועה' });
  b = await client.register('q-b', { name: 'יואב' });
  couple = await client.pair(a, b);
});
afterAll(() => app.close());
beforeEach(() => app.models.CoupleAnswer.destroy({ where: {} }));

const today = (user) => client.ok(user.cookie, 'GET', `/spaces/${couple.id}/questions/today`);
const answer = (user, text) => client.api(user.cookie, 'PUT', `/spaces/${couple.id}/questions/today`, { text });

test("the partner's answer stays hidden until I answer too, then both see both", async () => {
  const first = await today(a);
  expect(first).toMatchObject({ mine: null, partner: null, partnerAnswered: false, partnerName: 'יואב' });
  expect(first.question.length).toBeGreaterThan(5);
  expect(await today(b)).toMatchObject({ question: first.question });

  expect((await answer(b, 'הים בתל אביב')).data).toMatchObject({ mine: 'הים בתל אביב', partner: null });
  const before = await today(a);
  expect(before).toMatchObject({ partnerAnswered: true, partner: null });
  expect(JSON.stringify(before)).not.toContain('הים');

  expect((await answer(a, 'הקפה של הבוקר')).data).toMatchObject({ mine: 'הקפה של הבוקר', partner: 'הים בתל אביב' });
  expect(await today(b)).toMatchObject({ mine: 'הים בתל אביב', partner: 'הקפה של הבוקר' });
  // Changing it keeps one answer
  await answer(a, 'הקפה, ואת/ה');
  expect(await app.models.CoupleAnswer.count({ where: { spaceId: couple.id } })).toBe(2);
});

test('only in a couple journal, only for its members, never empty', async () => {
  expect((await client.api(a.cookie, 'GET', `/spaces/${a.spaceId}/questions/today`)).status).toBe(404);
  const stranger = await client.register('q-stranger');
  expect((await client.api(stranger.cookie, 'GET', `/spaces/${couple.id}/questions/today`)).status).toBe(404);
  expect((await answer(a, '   ')).status).toBe(400);
});

test('an earlier day I answered is always mine to read, and a day only the partner answered never shows; Israel’s date', async () => {
  const space = { id: couple.id, type: 'couple' };
  const day1 = new Date('2027-01-01T10:00:00Z');
  const day2 = new Date('2027-01-02T10:00:00Z');
  await questionService.answer(space, { id: a.id, name: 'נועה' }, 'שלי ביום הראשון', day1);
  await questionService.answer(space, { id: b.id, name: 'יואב' }, 'שלו ביום הראשון', day1);
  await questionService.answer(space, { id: b.id, name: 'יואב' }, 'רק יואב ביום השני', day2);
  const later = new Date('2027-01-03T10:00:00Z');
  const firstDay = { day: '2027-01-01', question: expect.any(String) };
  expect(await questionService.history(space, a.id, later)).toEqual([
    { ...firstDay, mine: 'שלי ביום הראשון', partner: 'שלו ביום הראשון' },
  ]);
  expect(await questionService.history(space, b.id, later)).toEqual([
    { day: '2027-01-02', question: expect.any(String), mine: 'רק יואב ביום השני', partner: null },
    { ...firstDay, mine: 'שלו ביום הראשון', partner: 'שלי ביום הראשון' },
  ]);
  // 23:30 UTC on Jan 1 is already Jan 2 in Israel
  expect((await questionService.today(space, a.id, new Date('2027-01-01T23:30:00Z'))).day).toBe('2027-01-02');
});

test('whoever answered first hears that the answers opened, and changing an answer tells nothing', async () => {
  const { newsService } = await import('../src/services/news.service.js');
  const told = vi.spyOn(newsService, 'tell').mockResolvedValue();
  await answer(a, 'שלי');
  await answer(b, 'שלו');
  await answer(b, 'שלו, אחרת');
  expect(told.mock.calls.map(([, user, what]) => [user.id, what.kind])).toEqual([
    [a.id, 'answer'],
    [b.id, 'answered'],
  ]);
  told.mockRestore();
});
