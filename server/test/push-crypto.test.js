import { createPublicKey, verify } from 'node:crypto';
import { beforeAll, expect, test } from 'vitest';
import { fakeBrowser } from './helpers/pushBrowser.js';

// A pure helper, but src is imported only after the test settings, as everywhere (see helpers/app.js).
let encrypt, generateVapidKeys, vapidAuthorization;
beforeAll(async () => {
  ({ encrypt, generateVapidKeys, vapidAuthorization } = await import('../src/utils/webPushCrypto.js'));
});

// The values of RFC 8291, Appendix A (Web Push encryption).
const RFC = {
  plaintext: Buffer.from('V2hlbiBJIGdyb3cgdXAsIEkgd2FudCB0byBiZSBhIHdhdGVybWVsb24', 'base64url'),
  asPrivate: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  uaPublic: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  body: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
};

test('encrypts exactly as the RFC example does', () => {
  const body = encrypt(
    RFC.plaintext,
    { p256dh: RFC.uaPublic, auth: RFC.auth },
    { salt: Buffer.from(RFC.salt, 'base64url'), serverKeys: { privateKey: RFC.asPrivate } },
  );
  expect(body.toString('base64url')).toBe(RFC.body);
});

test('a browser with its own keys reads what was sent to it, and only it', () => {
  const browser = fakeBrowser();
  const body = encrypt('{"title":"שלום"}', browser.subscription.keys);
  expect(browser.read(body)).toBe('{"title":"שלום"}');
  expect(() => fakeBrowser().read(body)).toThrow();
});

test("the VAPID signature is the server key's, for that push service only, for 12 hours", () => {
  const keys = generateVapidKeys();
  const now = Date.UTC(2026, 11, 24);
  const header = vapidAuthorization('https://fcm.googleapis.com/fcm/send/abc', keys, 'https://example.com', now);
  const [, token, k] = header.match(/^vapid t=([^,]+), k=(.+)$/);
  expect(k).toBe(keys.publicKey);
  const [h, c, s] = token.split('.');
  expect(JSON.parse(Buffer.from(c, 'base64url'))).toEqual({
    aud: 'https://fcm.googleapis.com',
    exp: now / 1000 + 43_200,
    sub: 'https://example.com',
  });
  const pub = Buffer.from(keys.publicKey, 'base64url');
  const key = createPublicKey({
    format: 'jwk',
    key: {
      kty: 'EC',
      crv: 'P-256',
      x: pub.subarray(1, 33).toString('base64url'),
      y: pub.subarray(33).toString('base64url'),
    },
  });
  expect(
    verify('sha256', Buffer.from(`${h}.${c}`), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')),
  ).toBe(true);
});
