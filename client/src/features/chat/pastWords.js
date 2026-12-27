import { addDays, addMonths, startOfWeek } from '../../utils/dates.js';
import { MONTHS, phrase } from './dateWords.js';

/**
 * Finds the time a question about the past is of: "ב-2024", "בקיץ", "במרץ", "בשנה שעברה". Each gives its first and last day,
 * the last time it came round. Text has plain quotes and dashes (`plainText`).
 */

/** The seasons here: the first month (from 0), three months each. */
const SEASONS = { אביב: 2, קיץ: 5, סתיו: 8, חורף: 11 };
const months = (year, first, count) => [new Date(year, first, 1), new Date(year, first + count, 0)];
/** Of `rangeIn(year)`, the last one that already began. */
const latest = (today, rangeIn) =>
  [today.getFullYear(), today.getFullYear() - 1].map(rangeIn).find(([from]) => from <= today);

const LAST = '(?: (?<last>ה?אחרון|ה?אחרונה|שעבר|שעברה))?';
const YEAR = '(?:,? ?ב?-?(?:שנת )?(?<year>\\d{4}))?';

const RULES = [
  {
    pattern: phrase('(?:[בלמ]?-?|[במ]?שנת )(?<year>(?:19|20)\\d{2})'),
    range: ({ year }) => months(Number(year), 0, 12),
  },
  {
    pattern: phrase(`(?:[במ]?ה?)(?<season>${Object.keys(SEASONS).join('|')})${LAST}${YEAR}`),
    range: ({ season, year }, today) =>
      year ? months(Number(year), SEASONS[season], 3) : latest(today, (y) => months(y, SEASONS[season], 3)),
  },
  {
    pattern: phrase(`[במ](?:חודש )?(?<month>${MONTHS.join('|')})${LAST}${YEAR}`),
    range: ({ month, year }, today) => {
      const index = MONTHS.findIndex((names) => names.split('|').includes(month));
      return year ? months(Number(year), index, 1) : latest(today, (y) => months(y, index, 1));
    },
  },
  { pattern: phrase('ב?ה?שנה שעברה|אשתקד'), range: (_, today) => months(today.getFullYear() - 1, 0, 12) },
  { pattern: phrase('[בל]?השנה'), range: (_, today) => [new Date(today.getFullYear(), 0, 1), today] },
  {
    pattern: phrase('ב?ה?חודש (?:שעבר|האחרון|הקודם)'),
    range: (_, today) => {
      const before = addMonths(new Date(today.getFullYear(), today.getMonth(), 1), -1);
      return months(before.getFullYear(), before.getMonth(), 1);
    },
  },
  { pattern: phrase('[בל]?החודש'), range: (_, today) => [new Date(today.getFullYear(), today.getMonth(), 1), today] },
  {
    pattern: phrase('ב?ה?(?:סוף השבוע|סוף שבוע|סופ"?ש)(?: (?:שעבר|האחרון|הקודם))?'),
    range: (_, today) => {
      const friday = addDays(startOfWeek(today), today.getDay() >= 5 ? 5 : -2);
      return [friday, addDays(friday, 1)];
    },
  },
  {
    pattern: phrase('ב?ה?שבוע (?:שעבר|האחרון|הקודם)'),
    range: (_, today) => [addDays(startOfWeek(today), -7), addDays(startOfWeek(today), -1)],
  },
  { pattern: phrase('[בל]?השבוע'), range: (_, today) => [startOfWeek(today), today] },
];

/** { from, to, start, end }: the time that was said, and where its words are, or null. */
export function findPastRange(text, today) {
  for (const { pattern, range } of RULES) {
    const [match] = text.matchAll(pattern);
    if (!match) continue;
    const [from, to] = range(match.groups ?? {}, today);
    return { from, to, start: match.index + match[1].length, end: match.index + match[0].length };
  }
  return null;
}
