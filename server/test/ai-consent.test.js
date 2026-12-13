import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// Photos leave the server for the AI service only when the user chose it for that import. Here the service is ready to
// answer, and the test counts what reaches it.
const ai = vi.hoisted(() => ({ isEnabled: vi.fn(), describeMoment: vi.fn() }));
vi.mock('../src/services/aiDescriber.service.js', () => ({ aiDescriber: ai }));

let app, client, user;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  user = await client.register('importer');
});
afterAll(() => app.close());
beforeEach(() => {
  vi.clearAllMocks();
  ai.isEnabled.mockReturnValue(true);
  ai.describeMoment.mockResolvedValue({ title: 'שקיעה בחוף', text: 'היה נהדר.', mood: '🌅' });
});

/** Uploads four photos of one moment and asks for a plan, with these choices. */
async function plan(choices) {
  const photoIds = [];
  for (let minute = 0; minute < 4; minute++) {
    const meta = { takenAt: `2025-05-01T10:0${minute}:00Z`, takenOn: '2025-05-01' };
    photoIds.push((await client.uploadPhoto(user, user.spaceId, meta)).id);
  }
  return client.api(user.cookie, 'POST', `/spaces/${user.spaceId}/photo-import/plan`, { photoIds, ...choices });
}

test.each([
  ['without a choice', {}],
  ['when the user said no', { useAi: false }],
])('%s, nothing is sent, and the titles come from the place', async (_name, choices) => {
  const { status, data } = await plan(choices);
  expect(status).toBe(200);
  expect(data.aiEnabled).toBe(false);
  expect(data.moments.map((m) => m.title)).toEqual(['רגע ביחד']);
  expect(ai.describeMoment).not.toHaveBeenCalled();
});

test('when the user said yes, up to 3 small photos of each moment are sent', async () => {
  const { data } = await plan({ useAi: true });
  expect(data.aiEnabled).toBe(true);
  expect(data.moments.map((m) => [m.title, m.text, m.mood])).toEqual([['שקיעה בחוף', 'היה נהדר.', '🌅']]);
  expect(ai.describeMoment).toHaveBeenCalledTimes(1);
  expect(ai.describeMoment.mock.calls[0][1]).toHaveLength(3);
});

test('a yes means nothing when the server has no AI key, and only a real yes counts', async () => {
  expect((await plan({ useAi: 'true' })).status).toBe(400);
  ai.isEnabled.mockReturnValue(false);
  const { data } = await plan({ useAi: true });
  expect(data.aiEnabled).toBe(false);
  expect(data.moments.map((m) => m.title)).toEqual(['רגע ביחד']);
  expect(ai.describeMoment).not.toHaveBeenCalled();
});

test('an import that AI failed to describe still works', async () => {
  ai.describeMoment.mockResolvedValue(null);
  const { data } = await plan({ useAi: true });
  expect(data.moments.map((m) => m.title)).toEqual(['רגע ביחד']);
});

test('the app is told whether there is AI to choose', async () => {
  expect((await client.ok(null, 'GET', '/auth/config')).aiAvailable).toBe(true);
  ai.isEnabled.mockReturnValue(false);
  expect((await client.ok(null, 'GET', '/auth/config')).aiAvailable).toBe(false);
});
