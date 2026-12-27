import { expect, test } from 'vitest';
import { messageFor } from './fieldMessages.js';

test('a field that is missing is named, and what we have no words for is left to the browser', () => {
  const title = { type: 'text', name: 'מה עשיתם?', minLength: -1 };
  expect(messageFor({ valueMissing: true }, title)).toBe('חסר כאן: מה עשיתם');
  expect(messageFor({ valueMissing: true }, { ...title, name: '' })).toBe('צריך למלא כאן');
  expect(messageFor({ typeMismatch: true }, { type: 'email', name: 'אימייל' })).toBe('זו לא כתובת אימייל שלמה');
  expect(messageFor({ rangeOverflow: true }, { type: 'date', name: 'מתי?' })).toBe('');
});
