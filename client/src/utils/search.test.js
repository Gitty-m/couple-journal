import { describe, expect, test } from 'vitest';
import { matches, normalize, queryWords } from './search.js';

const finds = (query, ...texts) => matches(queryWords(query), ...texts);

describe('search in Hebrew', () => {
  test('ignores niqqud, final letters, quotes and case', () => {
    expect(normalize('שָׁלוֹם, "חוף" ים')).toBe('שלומ חופ ימ');
    expect(finds('שלום', 'שָׁלוֹם')).toBe(true);
    expect(finds('ים', 'חופשה ליד הים')).toBe(true);
    expect(finds('PARIS', 'טיול בparis')).toBe(true);
    expect(finds('סופ"ש', 'סופ״ש בצפון')).toBe(true);
  });

  test('finds a word through the letters glued before it, in the text or in the query', () => {
    expect(finds('חיפה', 'ובחיפה היה שמח')).toBe(true);
    expect(finds('בחיפה', 'טיול לחיפה')).toBe(true);
    expect(finds('אילת', 'חופשה באילת')).toBe(true);
  });

  test('a word may be typed in part, and every word of the query must be there', () => {
    expect(finds('אילת', 'חופשה באילת')).toBe(true);
    expect(finds('חופ', 'חופשה באילת')).toBe(true);
    expect(finds('חופשה גליל', 'חופשה באילת')).toBe(false);
    expect(finds('', 'כל דבר')).toBe(false);
  });

  test('a prefix taken off the searched word never turns it into the start of an unrelated one', () => {
    expect(finds('שמש', 'משהו טוב')).toBe(false);
    expect(finds('מלון', 'טיסה ללונדון')).toBe(false);
    expect(finds('שבת', 'אצל בתיה')).toBe(false);
    expect(finds('שבת', 'ארוחת שבת')).toBe(true);
    expect(finds('ובאילת', 'חופשה באילת')).toBe(true);
  });

  test('never drops a prefix that leaves less than two letters', () => {
    expect(finds('ים', 'בים')).toBe(true);
    expect(finds('ב', 'בית')).toBe(true);
    expect(finds('מים', 'ים')).toBe(false); // too short to read as "from the sea" without guessing
  });
});
