/* global self */
// The journal's service worker. It only shows reminders and opens the journal when one is tapped: no page, file or
// request goes through it, so the app works the same with it or without it.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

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
