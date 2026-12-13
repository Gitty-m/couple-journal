import { ADAR, ADAR_II, AV, IYAR, KISLEV, NISAN, SHEVAT, SIVAN, TISHREI } from '../utils/hebrewDate.js';

const FRIDAY = 5;
const SATURDAY = 6;
const SUNDAY = 0;
const MONDAY = 1;

/** Moves off Shabbat and the days beside it, together with the day of remembrance before it. */
const INDEPENDENCE_DAY = { month: IYAR, day: 5, moves: { [FRIDAY]: -1, [SATURDAY]: -2, [MONDAY]: 1 } };

/**
 * The holidays of the Israeli calendar (one day of Yom Tov), each from a Hebrew date and for `days` days (1 if not
 * said). In a leap year `leapMonth` replaces the month. `moves`: by the weekday it falls on, how many days it moves,
 * so that it doesn't touch Shabbat. `before`: that many days before the date it's counted from, after it moved.
 */
export const HOLIDAYS = [
  { name: 'ראש השנה', month: TISHREI, day: 1, days: 2 },
  { name: 'יום כיפור', month: TISHREI, day: 10 },
  { name: 'סוכות', month: TISHREI, day: 15 },
  { name: 'חול המועד סוכות', month: TISHREI, day: 16, days: 5 },
  { name: 'הושענא רבה', month: TISHREI, day: 21 },
  { name: 'שמחת תורה', month: TISHREI, day: 22 },
  { name: 'חנוכה', month: KISLEV, day: 25, days: 8 },
  { name: 'ט״ו בשבט', month: SHEVAT, day: 15 },
  { name: 'פורים', month: ADAR, leapMonth: ADAR_II, day: 14 },
  { name: 'שושן פורים', month: ADAR, leapMonth: ADAR_II, day: 15 },
  { name: 'פסח', month: NISAN, day: 15 },
  { name: 'חול המועד פסח', month: NISAN, day: 16, days: 5 },
  { name: 'שביעי של פסח', month: NISAN, day: 21 },
  { name: 'יום השואה', month: NISAN, day: 27, moves: { [FRIDAY]: -1, [SUNDAY]: 1 } },
  { name: 'יום הזיכרון', ...INDEPENDENCE_DAY, before: 1 },
  { name: 'יום העצמאות', ...INDEPENDENCE_DAY },
  { name: 'ל״ג בעומר', month: IYAR, day: 18 },
  { name: 'יום ירושלים', month: IYAR, day: 28 },
  { name: 'שבועות', month: SIVAN, day: 6 },
  { name: 'תשעה באב', month: AV, day: 9, moves: { [SATURDAY]: 1 } },
  { name: 'ט״ו באב', month: AV, day: 15 },
];
