import fs from 'node:fs/promises';

export const PASSWORD = 'secret-123';

/** The date `days` from now as YYYY-MM-DD (UTC, like the server's own check). */
export const isoDay = (days = 0) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

export const fixture = (name) => fs.readFile(new URL(`../fixtures/${name}`, import.meta.url));

/**
 * Everything a test does to the API of the app at `baseUrl`, the way a browser would: over HTTP, with a cookie.
 * `headers` go with every request (the browser tests, e2e/, use this client too).
 */
export function createClient(baseUrl, { headers = {} } = {}) {
  /** Calls the API. `cookie` is null when signed out; JSON is parsed, a file comes back as a Buffer. */
  async function api(cookie, method, path, body) {
    const isForm = body instanceof FormData;
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...headers,
        ...(cookie && { cookie }),
        ...(body && !isForm && { 'Content-Type': 'application/json' }),
      },
      body: body && !isForm ? JSON.stringify(body) : body,
    });
    const isJson = response.headers.get('content-type')?.includes('application/json');
    const data = isJson ? await response.json() : Buffer.from(await response.arrayBuffer());
    const setCookie = response.headers.getSetCookie()[0] ?? null;
    return {
      status: response.status,
      data,
      headers: response.headers,
      setCookie,
      cookie: setCookie?.split(';')[0] ?? null,
    };
  }

  /** Like api(), but fails right away on an unexpected status: for the steps that set a test up. */
  async function ok(cookie, method, path, body) {
    const result = await api(cookie, method, path, body);
    if (result.status >= 400) {
      throw new Error(`${method} ${path} answered ${result.status}: ${JSON.stringify(result.data)}`);
    }
    return result.data;
  }

  const spaces = (user) => ok(user.cookie, 'GET', '/spaces');

  /** A new account, with its cookie and personal space. `profile` is what PATCH /users/me takes. */
  async function register(name, profile) {
    const email = `${name}@example.com`;
    const result = await api(null, 'POST', '/auth/register', { email, password: PASSWORD });
    if (result.status !== 201) throw new Error(`Sign-up answered ${result.status}: ${JSON.stringify(result.data)}`);
    const user = { id: result.data.user.id, email, cookie: result.cookie };
    if (profile) await ok(user.cookie, 'PATCH', '/users/me', profile);
    const [personal] = await spaces(user);
    return { ...user, spaceId: personal.id };
  }

  /** `inviter` invites and `joiner` joins; returns their couple space. */
  async function pair(inviter, joiner) {
    const { code } = await ok(inviter.cookie, 'POST', '/couple/invite');
    return ok(joiner.cookie, 'POST', '/couple/join', { code });
  }

  function photoForm(photo, meta = {}, type = 'image/jpeg') {
    const form = new FormData();
    if (photo) form.set('photo', new Blob([photo], { type }), 'photo');
    for (const [key, value] of Object.entries(meta)) form.set(key, String(value));
    return form;
  }

  /** Uploads a photo (staged: not in a memory yet) and returns its row. */
  async function uploadPhoto(user, spaceId, meta) {
    return ok(user.cookie, 'POST', `/spaces/${spaceId}/photos`, photoForm(await fixture('with-gps.jpg'), meta));
  }

  const createMemory = (user, spaceId, data = {}) =>
    ok(user.cookie, 'POST', `/spaces/${spaceId}/memories`, { title: 'פיקניק', date: '2025-05-01', ...data });

  /** A memory with one photo. Photos join memories only through the import, as in the app. */
  async function createMemoryWithPhoto(user, spaceId, { title = 'טיול', ...meta } = {}) {
    const photo = await uploadPhoto(user, spaceId, { takenAt: '2025-05-01T10:00:00Z', takenOn: '2025-05-01', ...meta });
    await ok(user.cookie, 'POST', `/spaces/${spaceId}/photo-import`, {
      moments: [{ title, date: '2025-05-01', photoIds: [photo.id] }],
    });
    const memories = await ok(user.cookie, 'GET', `/spaces/${spaceId}/memories`);
    return memories.find((m) => m.photos.some((p) => p.id === photo.id));
  }

  /** Edits a memory or an event (`path`: its own) over its version as it is now, as a form that was just opened does. */
  async function edit(user, path, change) {
    const [list, id] = [path.slice(0, path.lastIndexOf('/')), path.slice(path.lastIndexOf('/') + 1)];
    const { revision } = (await ok(user.cookie, 'GET', list)).find((row) => row.id === id);
    return ok(user.cookie, 'PATCH', path, { ...change, revision });
  }

  return { api, ok, spaces, register, pair, photoForm, uploadPhoto, createMemory, createMemoryWithPhoto, edit };
}
