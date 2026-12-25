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

/** Who is signed in here now (null: nobody). The worker erases what it kept of anyone else. */
export async function tellWorkerWho(userId) {
  if (!isSupported()) return;
  const registration = await navigator.serviceWorker.ready.catch(() => null);
  registration?.active?.postMessage({ type: 'user', id: userId ?? null });
}
