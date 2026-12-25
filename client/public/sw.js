/* global self, caches */
// The journal's service worker. It shows reminders and opens the journal when one is tapped, and it keeps the
// journal open without a connection:
// - The app itself (the page, its scripts and styles) is kept on this device, and used only when the network fails.
// - The journal last seen is kept for the account signed in here: its answers (/api) and small photos, again used
//   only when the network fails. The page says who is signed in ({ type: 'user', id }); a sign-out (id: null) or
//   another account erases what was kept, so nobody else on this device opens it.
// Nothing is ever answered from here while the network answers, so online the app works the same with it or without.

const SHELL = 'zugi-shell-v1';
const DATA = 'zugi-data-'; // + the user's id
const META = 'zugi-meta';
const USER_KEY = '/__zugi/user';
const MAX_DATA = 400; // answers and photos kept, the oldest go first

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      // The page and what it loads first; the rest is kept as it's used
      const cache = await caches.open(SHELL);
      const page = await fetch('/', { cache: 'no-store' }).catch(() => null);
      if (!page?.ok) return;
      const html = await page.clone().text();
      await cache.put('/', page);
      const own = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
      await Promise.all(own.map((url) => cache.add(url).catch(() => {})));
    })().then(() => self.skipWaiting()),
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

self.addEventListener('message', (event) => {
  if (event.data?.type === 'user') event.waitUntil(setUser(event.data.id || null));
});

async function trim(cache) {
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - MAX_DATA))) await cache.delete(key);
}

/** The network first; what was kept only when it fails. A refused or failed answer is never kept. */
async function networkFirst(request, cacheName) {
  try {
    const response = await fetch(request);
    if (response.ok && cacheName) {
      const cache = await caches.open(cacheName);
      await cache.delete(request); // re-added at the end, as the newest
      await cache.put(request, response.clone());
      if (cacheName !== SHELL) await trim(cache);
    }
    return response;
  } catch (err) {
    const kept = cacheName && (await (await caches.open(cacheName)).match(request));
    if (!kept) throw err;
    // Marked, so the page says it's showing what was loaded before (api/http.js)
    const headers = new Headers(kept.headers);
    headers.set('X-Zugi-Kept', '1');
    return new Response(kept.body, { status: kept.status, statusText: kept.statusText, headers });
  }
}

/** What the journal shows: its answers and small photos. Not exports, full photos, or anything about signing in. */
const isJournalData = (url) =>
  url.pathname.startsWith('/api/') &&
  !url.pathname.startsWith('/api/auth/') &&
  !url.pathname.includes('/export') &&
  (!url.pathname.endsWith('/file') || url.searchParams.get('size') === 'thumb');

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => (await (await caches.open(SHELL)).match('/')) ?? Response.error()),
    );
  } else if (url.pathname.startsWith('/assets/')) {
    // Each file's name changes with its contents: one kept is always right
    event.respondWith(
      (async () => (await (await caches.open(SHELL)).match(request)) ?? networkFirst(request, SHELL))(),
    );
  } else if (isJournalData(url)) {
    event.respondWith(
      (async () => {
        const user = await currentUser();
        return networkFirst(request, user ? DATA + user : null);
      })(),
    );
  }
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
