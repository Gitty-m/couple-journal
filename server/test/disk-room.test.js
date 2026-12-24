import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient, fixture } from './helpers/client.js';

// Everyone's photos share one disk: an upload that would leave too little room for the database and its backups is
// refused, whoever sends it, and the refusal says nothing about the computer.
let app, client;
beforeAll(async () => {
  // More room kept free than any disk has.
  app = await startApp({ env: { UPLOADS_MIN_FREE_MB: String(1024 ** 3) } });
  client = createClient(app.baseUrl);
});
afterAll(() => app.close());

test('no room on the disk: the upload is refused, and nothing is kept', async () => {
  const user = await client.register('disk-full');
  const result = await client.api(
    user.cookie,
    'POST',
    `/spaces/${user.spaceId}/photos`,
    client.photoForm(await fixture('plain.jpg')),
  );
  expect(result.status).toBe(507);
  expect(result.data.error).toMatchObject({ details: { code: 'disk_full' } });
  expect(result.data.error.message).not.toMatch(/[A-Z]:\\|\/tmp|\/home/);
  expect(await app.models.Photo.count()).toBe(0);
});
