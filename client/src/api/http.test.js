import { afterEach, expect, test, vi } from 'vitest';
import { connection } from './connection.js';
import { http, onUnauthorized } from './http.js';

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

test('something on the way that says the server is down means no connection, and so does an answer that was cut off', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('<h1>bad gateway</h1>', { status: 502 })),
  );
  await expect(http.get('/spaces')).rejects.toMatchObject({ status: 0 });
  expect(connection.isOnline()).toBe(false);
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('[{"id":', { status: 200 })),
  );
  await expect(http.get('/spaces')).rejects.toMatchObject({ status: 0 });
  // The server's own words about something that isn't available are its answer
  vi.stubGlobal('fetch', answer(503, { error: { message: 'לא מוגדר' } }));
  await expect(http.get('/spaces')).rejects.toMatchObject({ status: 503, message: 'לא מוגדר' });
  expect(connection.isOnline()).toBe(true);
});

test('a computer that says nothing is not waited for for ever, except for an upload', async () => {
  vi.useFakeTimers();
  const silent = vi.fn(
    (_url, { signal }) =>
      new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason))),
  );
  vi.stubGlobal('fetch', silent);
  const asked = expect(http.get('/spaces')).rejects.toMatchObject({ status: 0 });
  let uploaded = false;
  http.post('/spaces/1/photos', new FormData()).catch(() => (uploaded = true));
  await vi.advanceTimersByTimeAsync(60_000);
  await asked;
  expect(uploaded).toBe(false);
  vi.useRealTimers();
});

test('a 401 tells that the session ended, unless the call asked just that', async () => {
  const told = vi.fn();
  const stop = onUnauthorized(told);
  vi.stubGlobal('fetch', answer(401, { error: { message: 'צריך להתחבר' } }));
  await expect(http.get('/users/me', { asking401: true })).rejects.toMatchObject({ status: 401 });
  expect(told).not.toHaveBeenCalled();
  await expect(http.get('/users/me')).rejects.toMatchObject({ status: 401 });
  expect(told).toHaveBeenCalledTimes(1);
  stop();
});
