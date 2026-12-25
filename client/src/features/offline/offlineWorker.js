import { IDEA_CATEGORIES } from '../../constants/ideas.js';

/**
 * The service worker (public/sw.js) keeps the journal open without a connection. It needs to know who is signed in on
 * this device, so that it keeps only their journal and erases it when they sign out.
 */
const isSupported = () => typeof window !== 'undefined' && window.isSecureContext && 'serviceWorker' in navigator;

/** Starts the worker once the page has loaded, so it never slows the first look. */
export function startOfflineWorker() {
  if (!isSupported()) return;
  const register = () => navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

/**
 * After the first look, asks the worker to keep the journal: what was loaded before the worker was there to see it, and
 * the lists every page is made of. What is kept already isn't asked for again, so later this costs nothing.
 */
export async function keepJournal(userId, spaceIds) {
  if (!isSupported()) return;
  const registration = await navigator.serviceWorker.ready.catch(() => null);
  const loaded = performance.getEntriesByType('resource').map(({ name }) => name);
  const kinds = ['memories', 'events', 'ideas', ...Object.keys(IDEA_CATEGORIES).map((c) => `ideas?category=${c}`)];
  const lists = spaceIds.flatMap((id) => kinds.map((kind) => `/api/spaces/${id}/${kind}`));
  registration?.active?.postMessage({
    type: 'keep',
    id: userId,
    urls: ['/api/auth/config', '/api/users/me', '/api/spaces', '/api/idea-suggestions', ...lists, ...loaded],
  });
}

/** Who is signed in here now (null: nobody). The worker erases what it kept of anyone else. */
export async function tellWorkerWho(userId) {
  if (!isSupported()) return;
  const registration = await navigator.serviceWorker.ready.catch(() => null);
  registration?.active?.postMessage({ type: 'user', id: userId ?? null });
}
