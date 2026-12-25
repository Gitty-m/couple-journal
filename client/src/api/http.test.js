import { afterEach, expect, test, vi } from 'vitest';
import { connection } from './connection.js';
import { http } from './http.js';

const answer = (status, body) => vi.fn(async () => new Response(body && JSON.stringify(body), { status }));
afterEach(() => vi.unstubAllGlobals());

test('a request that never arrives means no connection, and any answer means there is one', async () => {
  const seen = [];
  const unsubscribe = connection.subscribe(() => seen.push(connection.isOnline()));

  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
  await expect(http.get('/spaces')).rejects.toMatchObject({ status: 0 });
  await expect(http.get('/spaces')).rejects.toMatchObject({ status: 0 });
  expect(connection.isOnline()).toBe(false);

  // Even an error: the server was reached.
  vi.stubGlobal('fetch', answer(500, { error: { message: 'תקלה' } }));
  await expect(http.get('/spaces')).rejects.toMatchObject({ status: 500, message: 'תקלה' });
  expect(connection.isOnline()).toBe(true);

  vi.stubGlobal('fetch', answer(204));
  expect(await http.delete('/couple')).toBeNull();
  // Told only about changes, not about every request.
  expect(seen).toEqual([false, true]);
  unsubscribe();
});

test('an answer the offline worker kept from before gives its data, and says the server was not reached', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify([{ id: 1 }]), { status: 200, headers: { 'X-Zugi-Kept': '1' } })),
  );
  expect(await http.get('/spaces')).toEqual([{ id: 1 }]);
  expect(connection.isOnline()).toBe(false);
  vi.stubGlobal('fetch', answer(200, []));
  await http.get('/spaces');
  expect(connection.isOnline()).toBe(true);
});
