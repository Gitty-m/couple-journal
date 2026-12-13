import { describe, expect, test } from 'vitest';
import { addDays, parseIsoDate, toIsoDate } from './dates.js';
import {
  formatHebrew,
  formatHebrewMonths,
  fromHebrew,
  hebrewNumeral,
  isLeapYear,
  monthLength,
  toHebrew,
} from './hebrewDate.js';

const onDay = (iso) => formatHebrew(parseIsoDate(iso));

describe('the Hebrew calendar', () => {
  test('every day from 1950 to 2100 is what the browser says, and comes back to itself', () => {
    const MONTHS = ['Nisan', 'Iyar', 'Sivan', 'Tamuz', 'Av', 'Elul', 'Tishri', 'Heshvan', 'Kislev', 'Tevet', 'Shevat'];
    const number = (name) => ({ Adar: 12, 'Adar I': 12, 'Adar II': 13 })[name] ?? MONTHS.indexOf(name) + 1;
    const intl = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long', year: 'numeric' });
    const wrong = [];
    for (let day = new Date(1950, 0, 1); day.getFullYear() <= 2100; day = addDays(day, 1)) {
      const parts = Object.fromEntries(intl.formatToParts(day).map(({ type, value }) => [type, value]));
      const hebrew = toHebrew(day);
      const same =
        hebrew.year === Number(parts.year) && hebrew.month === number(parts.month) && hebrew.day === Number(parts.day);
      if (!same || toIsoDate(fromHebrew(hebrew)) !== toIsoDate(day)) wrong.push(toIsoDate(day));
    }
    expect(wrong).toEqual([]);
  });

  test('leap years have two Adars', () => {
    expect([5784, 5785, 5786, 5787, 5788].map(isLeapYear)).toEqual([true, false, false, true, false]);
    expect([monthLength(5787, 12), monthLength(5787, 13), monthLength(5788, 12)]).toEqual([30, 29, 29]);
  });

  test('the 30th of a short month is the 1st of the next', () => {
    const short = [5785, 5786, 5787, 5788, 5789, 5790].find((year) => monthLength(year, 9) === 29);
    expect(toHebrew(fromHebrew({ year: short, month: 9, day: 30 }))).toEqual({ year: short, month: 10, day: 1 });
  });
});

describe('in words', () => {
  test('full dates', () => {
    expect(onDay('2026-12-13')).toBe('ג׳ בטבת תשפ״ז');
    expect(onDay('2026-09-12')).toBe('א׳ בתשרי תשפ״ז');
    expect(onDay('2027-03-23')).toBe('י״ד באדר ב׳ תשפ״ז');
    expect(onDay('2027-02-21')).toBe('י״ד באדר א׳ תשפ״ז');
    expect(onDay('2026-03-03')).toBe('י״ד באדר תשפ״ו');
  });

  test('numbers: 15 and 16 are written with ט, and one letter gets a geresh', () => {
    const letters = [1, 10, 11, 15, 16, 20, 29, 30, 5715, 5750, 5787, 5800].map(hebrewNumeral);
    expect(letters).toEqual(['א׳', 'י׳', 'י״א', 'ט״ו', 'ט״ז', 'כ׳', 'כ״ט', 'ל׳', 'תשט״ו', 'תש״נ', 'תשפ״ז', 'ת״ת']);
  });

  test('the months a range covers', () => {
    const covers = (start, end) => formatHebrewMonths(parseIsoDate(start), parseIsoDate(end));
    expect(covers('2026-12-01', '2026-12-31')).toBe('כסלו–טבת תשפ״ז');
    expect(covers('2026-09-01', '2026-09-30')).toBe('אלול תשפ״ו – תשרי תשפ״ז');
    expect(covers('2026-12-13', '2026-12-20')).toBe('טבת תשפ״ז');
  });
});
