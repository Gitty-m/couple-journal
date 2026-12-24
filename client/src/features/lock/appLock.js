import { ownStore } from '../../utils/ownStore.js';

/**
 * A lock on this device: a code (and, where the phone has one, its fingerprint or face) before the journal shows,
 * when it opens and when it comes back after a while. It is against whoever picks up the phone; the account itself is
 * still protected by its password. Kept per person in ownStore, so signing out removes it, and nothing goes to the server:
 * the code is kept only as a slow hash.
 */

const NAME = 'app-lock';
const ITERATIONS = 210_000;
export const PIN_LENGTH = { min: 4, max: 8 };
export const LOCK_AFTER = [
  { minutes: 0, label: 'מיד' },
  { minutes: 1, label: 'אחרי דקה' },
  { minutes: 5, label: 'אחרי 5 דקות' },
];
/** After this many wrong codes in a row, the account signs out on this device: the password opens it again. */
export const MAX_FAILURES = 10;

const toHex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (hex) => new Uint8Array(hex.match(/../g).map((h) => parseInt(h, 16)));

export const isValidPin = (pin) => new RegExp(`^\\d{${PIN_LENGTH.min},${PIN_LENGTH.max}}$`).test(pin);

export async function hashPin(pin, saltHex = toHex(crypto.getRandomValues(new Uint8Array(16)))) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(saltHex), iterations: ITERATIONS },
    key,
    256,
  );
  return { salt: saltHex, hash: toHex(bits) };
}

/** Constant time, so how long it takes says nothing about how close the guess was. */
export async function pinMatches(pin, { salt, hash }) {
  const { hash: tried } = await hashPin(pin, salt);
  let diff = tried.length ^ hash.length;
  for (let i = 0; i < Math.min(tried.length, hash.length); i++) diff |= tried.charCodeAt(i) ^ hash.charCodeAt(i);
  return diff === 0;
}

/** Seconds to wait before the next try, after this many wrong ones in a row: none for the first 4, then longer. */
export function waitAfter(failures) {
  if (failures < 5) return 0;
  return Math.min(30 * 2 ** (failures - 5), 300);
}

export const appLock = {
  /** { salt, hash, credentialId, afterMinutes, failures, waitUntil }, or null when there is no lock. */
  read: (userId) => ownStore.read(userId, NAME),
  save: (userId, lock) => ownStore.write(userId, NAME, lock),
  remove: (userId) => ownStore.remove(userId, NAME),

  /**
   * A wrong code, counted in what is stored now rather than in what this tab read when it opened: every tab and window
   * of this device shares one count and one wait, so opening another tab gives no fresh tries. Answers the lock as saved.
   */
  recordFailure(userId, now = Date.now()) {
    const lock = ownStore.read(userId, NAME);
    if (!lock) return null;
    const failures = (lock.failures ?? 0) + 1;
    const wait = waitAfter(failures);
    const saved = { ...lock, failures, waitUntil: wait ? now + wait * 1000 : null };
    ownStore.write(userId, NAME, saved);
    return saved;
  },

  /** The right code (or fingerprint): the count starts again. */
  recordSuccess(userId) {
    const lock = ownStore.read(userId, NAME);
    if (lock) ownStore.write(userId, NAME, { ...lock, failures: 0, waitUntil: null });
  },

  /** Whether `event` (a `storage` event from another tab) changed this person's lock. */
  changedBy: (event, userId) => event.key === null || event.key === ownStore.keyOf(userId, NAME),
};

/** Whether this device can ask for its fingerprint or face (a platform authenticator). */
export async function canUseBiometrics() {
  try {
    return Boolean(await window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable?.());
  } catch {
    return false;
  }
}

/**
 * Registers this device's fingerprint or face for the lock and returns the credential's id. The phone keeps the key;
 * only the phone's own check matters here, so nothing is sent to the server.
 */
export async function registerBiometrics(user) {
  const credential = await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'יומן זוגי' },
      user: { id: new TextEncoder().encode(user.id), name: user.email, displayName: user.name || user.email },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
      timeout: 60_000,
    },
  });
  return toHex(credential.rawId);
}

/** Asks the phone for the fingerprint or face registered for the lock. True only when the phone checked the person. */
export async function checkBiometrics(credentialId) {
  try {
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ type: 'public-key', id: fromHex(credentialId), transports: ['internal'] }],
        userVerification: 'required',
        timeout: 60_000,
      },
    });
    // Flags byte of the authenticator data: bit 2 is "user verified".
    const flags = new Uint8Array(assertion.response.authenticatorData)[32];
    return Boolean(flags & 0b100);
  } catch {
    return false;
  }
}
