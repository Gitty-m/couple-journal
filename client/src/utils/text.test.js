import { expect, test } from 'vitest';
import { listed } from './text.js';

test('a list in a sentence, without what is not there', () => {
  expect(listed(['הפיד', 'סטוריז', 'פרופילים'])).toBe('הפיד, סטוריז ופרופילים');
  expect(listed(['הפיד', false, 'פרופילים'])).toBe('הפיד ופרופילים');
  expect(listed(['הפיד', false, undefined])).toBe('הפיד');
  expect(listed([])).toBe('');
});
