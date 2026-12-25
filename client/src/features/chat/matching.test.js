import { expect, test } from 'vitest';
import { isSameDay, parseIsoDate } from '../../utils/dates.js';
import { bestMatches } from './matching.js';

const events = [
  { title: 'סרט', type: 'date', date: '2026-12-17' },
  { title: 'ארוחת ערב בנמל', type: 'date', date: '2026-12-19' },
  { title: 'טיול לאילת', type: 'trip', date: '2026-12-29' },
  { title: 'יום הולדת של אמא', type: 'birthday', date: '2027-03-12' },
];
const find = (title, date = null) =>
  bestMatches(events, { title, date: date && parseIsoDate(date) }, (event, day) =>
    isSameDay(parseIsoDate(event.date), day),
  ).map((e) => e.title);

test('by its name, also with a letter before it', () => {
  expect(find('הסרט')).toEqual(['סרט']);
  expect(find('לאילת')).toEqual(['טיול לאילת']);
  expect(find('יום ההולדת של אמא')).toEqual(['יום הולדת של אמא']);
});

test('by its type, when the name does not say', () => {
  expect(find('הדייט')).toEqual(['סרט', 'ארוחת ערב בנמל']);
  expect(find('הדייט', '2026-12-19')).toEqual(['ארוחת ערב בנמל']);
  expect(find('החופשה')).toEqual(['טיול לאילת']);
});

test('by its date alone, or not at all', () => {
  expect(find('האירוע', '2026-12-17')).toEqual(['סרט']);
  expect(find('הסרט', '2026-12-19')).toEqual([]);
  expect(find('רופא שיניים')).toEqual([]);
  expect(find('הטיול לירושלים')).toEqual([]);
});
