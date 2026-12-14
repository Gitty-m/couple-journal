import { expect, test } from 'vitest';
import { lastError } from '../../utils/lastError.js';
import { browserOf, problemUrl, screenOf } from './problemDetails.js';

test('a screen is named without saying whose it is', () => {
  expect(screenOf('/')).toBe('/');
  expect(screenOf('/memories/import')).toBe('/memories/import');
  expect(screenOf('/memories/5f0c6f0e-0000-4000-8000-000000000000')).toBe('/memories/…');
  expect(screenOf('/u/dana.yoav')).toBe('/u/…');
  expect(screenOf('/דנה/settings')).toBe('/…/settings');
});

test('the browser and the device, in a few words', () => {
  const safari = 'Version/19.0 Mobile/15E148 Safari/604.1';
  const chrome = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0';
  expect(browserOf(`Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) ${safari}`)).toBe('Safari 19, iPhone');
  expect(browserOf(`Mozilla/5.0 (iPhone; CPU iPhone OS 19_0) CriOS/142.0 Mobile/15E148 Safari/604.1`)).toBe(
    'Chrome 142, iPhone',
  );
  expect(browserOf(`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${chrome} Safari/537.36`)).toBe('Chrome 142, Windows');
  expect(browserOf(`Mozilla/5.0 (Windows NT 10.0) ${chrome} Safari/537.36 Edg/142.0.0.0`)).toBe('Edge 142, Windows');
  expect(browserOf(`Mozilla/5.0 (Linux; Android 16; K) ${chrome} Mobile Safari/537.36`)).toBe('Chrome 142, Android');
  expect(browserOf('something')).toBe('דפדפן אחר');
});

test('an error is known by its kind and place, never by its words', () => {
  const error = new TypeError('"היום היה נפלא" is not valid');
  error.stack = `TypeError: "היום היה נפלא" is not valid\n    at f (http://localhost/assets/index-a1.js:3:120)`;
  expect(lastError.placeOf(error)).toBe('TypeError index-a1.js:3:120');
  expect(lastError.placeOf(undefined)).toBe('Error');
  lastError.remember('a1b2c3d4');
  expect(problemUrl('/m/123')).toBe(`/problem?${new URLSearchParams({ page: '/m/…', error: 'a1b2c3d4' })}`);
});
