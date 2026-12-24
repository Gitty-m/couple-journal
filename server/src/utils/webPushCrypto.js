import { createCipheriv, createECDH, createPrivateKey, hkdfSync, randomBytes, sign } from 'node:crypto';

/**
 * Web Push with node's own crypto, no library: the message is encrypted for the one browser that subscribed
 * (RFC 8291, "aes128gcm" of RFC 8188), and the request is signed with the server's own key (VAPID, RFC 8292),
 * so the push service (Google, Apple, Mozilla) carries it without being able to read it.
 */

const b64url = (buffer) => Buffer.from(buffer).toString('base64url');
const fromB64url = (text) => Buffer.from(text, 'base64url');
/** One record holds the whole message: reminders are a few hundred bytes. */
const RECORD_SIZE = 4096;

/** A new key pair for the server: { publicKey, privateKey }, base64url (the public one is what browsers ask for). */
export function generateVapidKeys() {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  return { publicKey: b64url(ecdh.getPublicKey()), privateKey: b64url(ecdh.getPrivateKey()) };
}

/**
 * The body to send to one subscription: `p256dh` and `auth` are what the browser gave (base64url). `salt` and
 * `serverKeys` are only for the RFC's test vector; normally both are new for every message.
 */
export function encrypt(plaintext, { p256dh, auth }, { salt = randomBytes(16), serverKeys } = {}) {
  const uaPublic = fromB64url(p256dh);
  const ecdh = createECDH('prime256v1');
  if (serverKeys) ecdh.setPrivateKey(fromB64url(serverKeys.privateKey));
  else ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();
  const sharedSecret = ecdh.computeSecret(uaPublic);

  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic]);
  const ikm = Buffer.from(hkdfSync('sha256', sharedSecret, fromB64url(auth), keyInfo, 32));
  const cek = Buffer.from(hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));

  const cipher = createCipheriv('aes-128-gcm', cek, nonce);
  // 0x02: the last (and only) record, with no padding.
  const body = Buffer.concat([
    cipher.update(Buffer.concat([Buffer.from(plaintext), Buffer.from([2])])),
    cipher.final(),
  ]);
  const header = Buffer.alloc(21);
  salt.copy(header, 0);
  header.writeUInt32BE(RECORD_SIZE, 16);
  header.writeUInt8(asPublic.length, 20);
  return Buffer.concat([header, asPublic, body, cipher.getAuthTag()]);
}

/** The Authorization header for one push service (its origin), signed with the server's key, good for 12 hours. */
export function vapidAuthorization(endpoint, { publicKey, privateKey }, subject, now = Date.now()) {
  const audience = new URL(endpoint).origin;
  const header = b64url(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const claims = b64url(JSON.stringify({ aud: audience, exp: Math.floor(now / 1000) + 12 * 60 * 60, sub: subject }));
  const pub = fromB64url(publicKey);
  const key = createPrivateKey({
    format: 'jwk',
    key: { kty: 'EC', crv: 'P-256', d: privateKey, x: b64url(pub.subarray(1, 33)), y: b64url(pub.subarray(33, 65)) },
  });
  const signature = sign('sha256', Buffer.from(`${header}.${claims}`), { key, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${header}.${claims}.${b64url(signature)}, k=${publicKey}`;
}
