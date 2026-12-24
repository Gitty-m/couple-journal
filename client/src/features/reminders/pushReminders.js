import { pushApi } from '../../api/push.api.js';
import { ownStore } from '../../utils/ownStore.js';

/** Kept for this user on this device: they turned reminders on here. Signing out erases it, as all of ownStore. */
const TURNED_ON = 'reminders';

/** Notifications from a page need https (or localhost), a service worker and the Push API. */
export const isSupported = () =>
  typeof window !== 'undefined' &&
  window.isSecureContext &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window;

export const isIphone = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // an iPad says it's a Mac

/** Opened from the home screen, not in the browser: on an iPhone, only then can a web app get notifications. */
export const isInstalled = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone;

/** 'granted', 'denied', or 'default' (not asked yet). */
export const permission = () => (isSupported() ? Notification.permission : 'denied');

/** The key as the Push API takes it. */
function keyBytes(base64url) {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')), (c) => c.charCodeAt(0));
}

const sameKey = (subscription, key) => {
  const own = subscription.options?.applicationServerKey;
  if (!own) return true; // Older browsers don't say: kept as it is
  const a = new Uint8Array(own);
  return a.length === key.length && a.every((byte, i) => byte === key[i]);
};

async function registration() {
  return navigator.serviceWorker.getRegistration('/');
}

/** This browser's subscription, when it has one. */
export async function currentSubscription() {
  if (!isSupported()) return null;
  return (await registration())?.pushManager.getSubscription() ?? null;
}

/** Whether this user turned reminders on in this browser, and it's still subscribed. */
export async function isOn(userId) {
  return Boolean(ownStore.read(userId, TURNED_ON) && (await currentSubscription()));
}

/** Asks the browser for permission (it shows its own question), subscribes, and tells the server. */
export async function turnOn(userId) {
  if ((await Notification.requestPermission()) !== 'granted') {
    throw new Error('הדפדפן לא קיבל רשות להראות התראות. אפשר להתיר אותן בהגדרות של הדפדפן או של הטלפון');
  }
  const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;
  const key = keyBytes((await pushApi.key()).publicKey);
  let subscription = await reg.pushManager.getSubscription();
  // Made with another key (a journal restored from before the key existed, say): it would get nothing.
  if (subscription && !sameKey(subscription, key)) {
    await subscription.unsubscribe();
    subscription = null;
  }
  try {
    subscription ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  } catch {
    // The browser's own push service (Google's, Apple's) didn't answer: no connection, or a browser without one.
    throw new Error('שירות ההתראות של הדפדפן לא זמין כרגע. אפשר לנסות שוב מאוחר יותר');
  }
  await pushApi.subscribe(subscription.toJSON());
  ownStore.write(userId, TURNED_ON, true);
}

/** The server first: if it can't be told (no connection), nothing changes here and the failure is shown. */
export async function turnOff(userId) {
  const subscription = await currentSubscription();
  if (subscription) {
    await pushApi.unsubscribe(subscription.endpoint);
    await subscription.unsubscribe();
  }
  ownStore.remove(userId, TURNED_ON);
}

/**
 * Once the app opens: a subscription this user turned on is told to the server again, since it goes with the session
 * (a new sign-in or a password change starts another one). Nothing is asked, and nothing happens if it's off.
 */
export async function keepOn(userId) {
  if (!ownStore.read(userId, TURNED_ON) || permission() !== 'granted') return;
  const subscription = await currentSubscription();
  if (subscription) await pushApi.subscribe(subscription.toJSON());
}

/** After signing out: this browser stops getting anyone's reminders (the server forgets it at its next send). */
export async function forgetHere() {
  await (await currentSubscription())?.unsubscribe();
}
