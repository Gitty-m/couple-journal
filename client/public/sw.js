/* global self, caches */
// The journal's service worker. It shows reminders and opens the journal when one is tapped, and it keeps the
// journal open when the computer it runs on can't be reached:
// - The app itself (the page, its scripts and styles) is kept on this device.
// - The journal last seen is kept for the account signed in here: its answers (/api) and small photos. The page says who
//   is signed in ({ type: 'user', id }); a sign-out (id: null) or another account erases what was kept, so nobody else
//   on this device opens it. What the page loaded before this worker began, it asks to keep ({ type: 'keep' }).
// The network always comes first. What was kept is used when it fails, when something on the way says the computer is
// down (502 to 504), and when no answer comes for a while: a computer that is asleep doesn't refuse, it says nothing.

const SHELL = 'zugi-shell-v1';
const DATA = 'zugi-data-'; // + the user's id
const META = 'zugi-meta';
const USER_KEY = '/__zugi/user';
/** How many are kept of each, the oldest go first. Apart, so many photos never push out the lists they belong to. */
const MAX_ANSWERS = 200;
const MAX_PHOTOS = 400;
/** How long to wait for an answer before showing what was kept, and for how long after that not to wait again. */
const PATIENCE_MS = 4000;
const QUIET_MS = 15_000;
const DOWN = [502, 503, 504];

let quietUntil = 0;

/** The page as the server gives it now, with the files it names. Those of older versions go. */
async function keepShell() {
  const page = await fetch('/', { cache: 'no-store' }).catch(() => null);
  if (!page?.ok) return;
  const cache = await caches.open(SHELL);
  const html = await page.clone().text();
  const before = await cache.match('/');
  if (before && (await before.text()) === html) return;
  const own = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
  // Its files first: a page without them opens nothing
  for (const url of own) if (!(await cache.match(url))) await cache.add(url);
  await cache.put('/', page);
  for (const request of await cache.keys()) {
    const { pathname } = new URL(request.url);
    if (before && /\.(js|css)$/.test(pathname) && !own.includes(pathname)) await cache.delete(request);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    keepShell()
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = [SHELL, META];
      const user = await currentUser();
      if (user) keep.push(DATA + user);
      for (const name of await caches.keys()) if (!keep.includes(name)) await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});

async function currentUser() {
  const saved = await (await caches.open(META)).match(USER_KEY);
  return saved ? (await saved.text()) || null : null;
}

/** Who is signed in here now. Anyone else's kept journal goes at once. */
async function setUser(id) {
  const meta = await caches.open(META);
  if (id) await meta.put(USER_KEY, new Response(id));
  else await meta.delete(USER_KEY);
  for (const name of await caches.keys()) if (name.startsWith(DATA) && name !== DATA + id) await caches.delete(name);
}

const isPhoto = (url) => url.pathname.endsWith('/file');

async function trim(cache) {
  const keys = await cache.keys();
  const [photos, answers] = [[], []];
  for (const key of keys) (isPhoto(new URL(key.url)) ? photos : answers).push(key);
  const old = [
    ...photos.slice(0, Math.max(0, photos.length - MAX_PHOTOS)),
    ...answers.slice(0, Math.max(0, answers.length - MAX_ANSWERS)),
  ];
  for (const key of old) await cache.delete(key);
}

/** A refusal that says the thing isn't theirs to see any more (signed out, not allowed, deleted, never was). */
const REFUSED = [401, 403, 404, 410];

/**
 * Keeps a good answer of `user`'s journal, unless they signed out while it was on its way. A refusal drops what was kept
 * for it: what the server no longer shows them never opens again without a connection.
 */
async function keepAnswer(user, request, response) {
  if (!user || (await currentUser()) !== user) return;
  const cache = await caches.open(DATA + user);
  if (REFUSED.includes(response.status)) {
    // A memory refused takes its kept photos and comments with it
    const item = pathOf(request).match(ITEM);
    if (item && item[2] === 'memories' && !pathOf(request).slice(item[0].length))
      await forgetItems(cache, 'memories', new Set([item[3]]));
    else await cache.delete(request);
  }
  if (!response.ok) return;
  await forgetWhatIsGone(cache, new URL(request.url), response.clone());
  await cache.delete(request); // re-added at the end, as the newest
  await cache.put(request, response);
  await trim(cache);
  if ((await currentUser()) !== user) await caches.delete(DATA + user);
}

/** A journal's list of one kind: whole, or with ?category= one category of ideas. */
const LIST = /^\/api\/spaces\/([^/]+)\/(memories|events|ideas)$/;
/** One item of a journal, or something of it: /api/spaces/:journal/:kind/:id/... */
const ITEM = /^\/api\/spaces\/([^/]+)\/([^/]+)\/([^/?]+)/;
/** A memory's comments and likes, kept apart from its journal: /api/social/memories/:id/... */
const SOCIAL_MEMORY = /^\/api\/social\/memories\/([^/]+)\//;

const pathOf = (request) => new URL(request.url).pathname;
const keptJson = async (cache, request) => (await cache.match(request))?.json().catch(() => null);

/**
 * Drops all that was kept of these items of one `kind` (ids), in whatever journal it was opened: the item and what is
 * under it, its place in every kept list of that kind (a page can show an item from its list), and of a memory also its
 * photos, recordings and comments, as its kept answer names them.
 */
async function forgetItems(cache, kind, ids) {
  const keys = await cache.keys();
  const files = new Set();
  for (const request of keys) {
    if (pathOf(request).match(LIST)?.[2] === kind) {
      const kept = await keptJson(cache, request);
      const left = Array.isArray(kept) ? kept.filter((one) => !ids.has(one?.id)) : null;
      const answer = left && left.length < kept.length && (await cache.match(request));
      if (answer) await cache.put(request, new Response(JSON.stringify(left), { headers: answer.headers }));
      continue;
    }
    const item = pathOf(request).match(ITEM);
    if (!item || item[2] !== kind || !ids.has(item[3])) continue;
    const memory = kind === 'memories' && (await keptJson(cache, request));
    for (const file of [...(memory?.photos ?? []), ...(memory?.media ?? [])]) files.add(file?.id);
    await cache.delete(request);
  }
  for (const request of keys) {
    const path = pathOf(request);
    const item = path.match(ITEM);
    const isFile = item && ['photos', 'media'].includes(item[2]) && files.has(item[3]);
    if (isFile || (kind === 'memories' && ids.has(path.match(SOCIAL_MEMORY)?.[1]))) await cache.delete(request);
  }
}

/** /api/spaces no longer lists a journal (disconnected): all that was kept of it goes. */
async function forgetJournalsGone(cache, journals) {
  const open = new Set(journals.map((journal) => journal?.id));
  const memories = new Set();
  for (const request of await cache.keys()) {
    const journal = pathOf(request).match(/^\/api\/spaces\/([^/]+)\//)?.[1];
    if (!journal || open.has(journal)) continue;
    const item = pathOf(request).match(ITEM);
    if (item?.[2] === 'memories') memories.add(item[3]);
    await cache.delete(request);
  }
  if (memories.size) await forgetItems(cache, 'memories', memories);
}

/**
 * A fresh list says what is gone. Any item it would show (of the journals its items come from: a personal journal
 * lists the shared ones too; of its category) and doesn't, was deleted or moved: it goes from every other list kept of
 * that kind, and all that was kept of it goes too, so it never opens again offline.
 */
async function forgetWhatIsGone(cache, url, response) {
  const list = url.pathname.match(LIST);
  const isJournals = url.pathname === '/api/spaces';
  const category = url.searchParams.get('category');
  if ((!isJournals && !list) || [...url.searchParams.keys()].some((key) => key !== 'category')) return;
  const items = await response.json().catch(() => null);
  if (!Array.isArray(items)) return;
  if (isJournals) return forgetJournalsGone(cache, items);

  const [, journal, kind] = list;
  const listed = new Set(items.map((item) => item?.id));
  // A personal journal's list shows the shared journal's items too
  const journals = (await keptJson(cache, new Request(new URL('/api/spaces', url).href))) ?? [];
  const isPersonal = journals.some((one) => one?.id === journal && one.type === 'personal');
  const shared = isPersonal ? journals.filter((one) => one?.type === 'couple').map((one) => one.id) : [];
  const from = new Set([journal, ...shared, ...items.map((item) => item?.spaceId)]);
  const wouldShow = (item) => from.has(item?.spaceId) && (!category || item.category === category);
  const gone = new Set();
  for (const request of await cache.keys()) {
    const path = pathOf(request);
    const item = path.match(ITEM);
    if (path.match(LIST)?.[2] === kind) {
      const kept = await keptJson(cache, request);
      for (const one of Array.isArray(kept) ? kept : []) if (wouldShow(one) && !listed.has(one.id)) gone.add(one.id);
    } else if (!category && item?.[2] === kind && from.has(item[1]) && !listed.has(item[3])) gone.add(item[3]);
  }
  if (gone.size > 0) await forgetItems(cache, kind, gone);
}

/** Keeps `urls` that aren't kept yet: what the page loaded before the worker was there to see it. */
async function keepAll(user, urls) {
  if (!user || (await currentUser()) !== user) return;
  const shell = await caches.open(SHELL);
  const data = await caches.open(DATA + user);
  for (const path of urls) {
    const url = new URL(path, self.location.origin);
    if (url.origin !== self.location.origin) continue;
    const isAsset = url.pathname.startsWith('/assets/');
    if (!isAsset && !isJournalData(url)) continue;
    if (await (isAsset ? shell : data).match(url.href)) continue;
    const response = await fetch(url.href, { credentials: 'same-origin' }).catch(() => null);
    if (!response?.ok) continue;
    if (isAsset) await shell.put(url.href, response);
    else await keepAnswer(user, new Request(url.href), response);
  }
}

// One after the other: what is kept must follow who is signed in
let messages = Promise.resolve();
self.addEventListener('message', (event) => {
  const { type, id, urls } = event.data ?? {};
  if (type === 'user') messages = messages.then(() => setUser(id || null)).catch(() => {});
  if (type === 'keep') messages = messages.then(() => keepAll(id, urls)).catch(() => {});
  event.waitUntil(messages);
});

/** What was kept, marked, so the page says it's showing what was loaded before (api/http.js). */
function asKept(kept) {
  const headers = new Headers(kept.headers);
  headers.set('X-Zugi-Kept', '1');
  return new Response(kept.body, { status: kept.status, statusText: kept.statusText, headers });
}

/**
 * The network's answer, or `kept` when there is one and the network fails or keeps quiet. `answered(response)` runs on
 * the network's answer also when it comes too late to be shown, so the next look has it.
 */
async function networkOrKept(event, kept, answered) {
  const network = fetch(event.request).then((response) => {
    if (DOWN.includes(response.status)) return response;
    quietUntil = 0;
    // After the answer is on its way to the page: keeping it never slows the page down
    event.waitUntil(Promise.resolve(answered?.(response.clone())).catch(() => {}));
    return response;
  });
  if (!kept) return network;

  const isQuiet = Date.now() < quietUntil;
  const late = new Promise((resolve) => setTimeout(resolve, isQuiet ? 0 : PATIENCE_MS, 'late'));
  event.waitUntil(network.catch(() => {}));
  const first = await Promise.race([network.catch(() => null), late]);
  if (first === 'late' && !isQuiet) quietUntil = Date.now() + QUIET_MS;
  return first && first !== 'late' && !DOWN.includes(first.status) ? first : asKept(kept);
}

/** What the journal shows: its answers and small photos. Not exports, full photos, or anything about signing in. */
const isJournalData = (url) =>
  url.pathname.startsWith('/api/') &&
  // How the server is set up opens the app; who signs in and where isn't kept
  (url.pathname === '/api/auth/config' || !url.pathname.startsWith('/api/auth/')) &&
  !['/api/version', '/api/health'].includes(url.pathname) &&
  !url.pathname.includes('/export') &&
  // Asked just before deleting the account: only what is true now may answer it
  url.pathname !== '/api/users/me/deletion-preview' &&
  (!isPhoto(url) || url.searchParams.get('size') === 'thumb');

async function answerPage(event) {
  const kept = await (await caches.open(SHELL)).match('/');
  return networkOrKept(event, kept, () => keepShell());
}

/** Each file's name changes with its contents: one kept is always right. */
async function answerAsset(event) {
  const cache = await caches.open(SHELL);
  const kept = await cache.match(event.request);
  if (kept) return kept;
  const response = await fetch(event.request);
  if (response.ok) event.waitUntil(cache.put(event.request, response.clone()));
  return response;
}

async function answerData(event) {
  const user = await currentUser();
  const kept = user && (await (await caches.open(DATA + user)).match(event.request));
  return networkOrKept(event, kept, (response) => keepAnswer(user, event.request, response));
}

/** A full photo isn't kept, but its small one may be: better than none. */
async function answerFullPhoto(event, url) {
  const user = await currentUser();
  const small = new URL(url.href);
  small.search = '?size=thumb';
  const kept = user && (await (await caches.open(DATA + user)).match(small.href));
  return networkOrKept(event, kept);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // Not a file of the API that is opened or downloaded (the copy of the journal), however long it takes
    if (!url.pathname.startsWith('/api/')) event.respondWith(answerPage(event));
  } else if (url.pathname.startsWith('/assets/')) event.respondWith(answerAsset(event));
  else if (isJournalData(url)) event.respondWith(answerData(event));
  else if (/^\/api\/spaces\/[^/]+\/photos\/[^/]+\/file$/.test(url.pathname))
    event.respondWith(answerFullPhoto(event, url));
});

self.addEventListener('push', (event) => {
  let message = {};
  try {
    message = event.data?.json() ?? {};
  } catch {
    // Not one of ours: a notice is still owed for every push, so a plain one is shown.
  }
  event.waitUntil(
    self.registration.showNotification(message.title || 'יומן זוגי', {
      body: message.body || '',
      tag: message.tag,
      lang: 'he',
      dir: 'rtl',
      icon: '/icons/icon-192.png',
      data: { url: message.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // Only a page of the journal itself.
  const url = new URL(event.notification.data?.url || '/', self.location.origin);
  const target = url.origin === self.location.origin ? url.href : self.location.origin;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (!open) return self.clients.openWindow(target);
      await open.focus();
      open.postMessage({ type: 'open', path: new URL(target).pathname });
    })(),
  );
});
