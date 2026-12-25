import { addDays, addMonths } from '../../utils/dates.js';
import { word } from './vocabulary.js';
import { NUMBERS, UNITS, numberOf, phrase, valueOf, words } from './dateWords.js';

/** How long something goes on ("לשבוע", "ל-5 ימים"), and by how much it moves ("ביומיים", "בחצי שעה"). */

const COUNT = `(?<count>\\d{1,2}|${words(NUMBERS)})`;
/** "יומיים", "3 ימים", "שבוע". */
export const DAYS = `(?:${COUNT} )?(?<unit>${words(UNITS)})(?! (?:הבא|הקרוב|הזה|שעבר))`;
const MINUTES = {
  'חצי שעה': 30,
  'רבע שעה': 15,
  'שעה וחצי': 90,
  'שעה ורבע': 75,
  שעתיים: 120,
  שעה: 60,
};
/** Not "ליום הולדת", nor "לשבוע הספר" and "לשנה החדשה". */
const LENGTHS = Object.keys(UNITS)
  .filter((unit) => !unit.startsWith('יום|'))
  .join('|');
const FOR_DAYS = phrase(`ל-?(?:${COUNT} (?<unit>${words(UNITS)})|(?<alone>${LENGTHS}|יום אחד))(?! (?:ה\\S|שעבר))`);
const NIGHTS = phrase(`(?:ל-?|של |[לב]משך )?(?:${COUNT} לילות|(?<one>לילה אחד))`);
const DURING = phrase(`[לב]משך -?${DAYS}`);
const OF_DAYS = phrase(
  `של -?(?:${COUNT} (?<unit>ימים|שבועות|חודשים)|(?<alone>שבוע|שבועיים|יומיים|חודש|חודשיים|יום אחד))(?! ה\\S)`,
);
/** "טיול יומיים", "שבוע חופשה", "3 ימים באילת": of a holiday, also with no word that ties it. */
const HOLIDAY_DAYS = phrase(
  `(?:${COUNT} (?<unit>ימים|שבועות|חודשים)|(?<alone>יומיים|שבועיים|(?<!סוף )שבוע(?= (?:ב?חופש|ב?נופש|טיול|ב\\S))))`,
);
const TIME = `(?:(?<named>${words(MINUTES)})|${COUNT} (?<unit>שעות|דקות))`;
const BY_DAYS = phrase(`ב(?:עוד )?-?${DAYS}`);
const BY_TIME = phrase(`ב(?:עוד )?-?${TIME}`);
const FROM_NOW = phrase(`בעוד -?${TIME}`);
const DIRECTION = '(?<way>קדימה|אחורה)';
const ON_BY_DAYS = phrase(`(?:ב-?)?${DAYS} ${DIRECTION}`);
const ON_BY_TIME = phrase(`(?:ב-?)?${TIME} ${DIRECTION}`);

const firstIn = (text, pattern) => {
  const [match] = [...text.matchAll(pattern)];
  return match && { ...match.groups, start: match.index + match[1].length, end: match.index + match[0].length };
};

function inDays(found) {
  if (!found) return null;
  const { count, alone, start, end } = found;
  const unit = found.unit ?? alone.replace(' אחד', '');
  if (!count && /ימים|שבועות|חודשים|שנים/.test(unit)) return null; // "לימים": how many?
  const [days, months] = valueOf(UNITS, unit);
  const times = count ? numberOf(count) : 1;
  return { days: days * times, months: months * times, start, end };
}

/** The last day of what goes on for `length`, from `first` on. */
export const lastOf = (first, { days, months }) => addDays(addMonths(first, months), days - 1);

/** Four nights are five days. */
const ofNights = (found) => found && { ...found, days: (found.one ? 1 : numberOf(found.count)) + 1, months: 0 };

/** "לשבוע", "של 3 ימים", "ל-4 לילות", and of a holiday also "טיול יומיים": { days, months, start, end }, or null. */
export function findLength(text, { isHoliday = false } = {}) {
  const patterns = [DURING, FOR_DAYS, OF_DAYS, ...(isHoliday ? [HOLIDAY_DAYS] : [])];
  for (const pattern of patterns) {
    const length = inDays(firstIn(text, pattern));
    if (length) return length;
  }
  return ofNights(firstIn(text, NIGHTS));
}

/** Whether a length of time is left in the name: it wasn't understood. */
export const hasLength = (title) => word(`יומיים|ימים|שבועיים|לילות`).test(title);

const minutesOf = ({ named, count, unit }) => (named ? MINUTES[named] : numberOf(count) * (unit === 'שעות' ? 60 : 1));

/** "בעוד שעתיים", from now: { minutes, start, end }, or null. */
export function findFromNow(text) {
  const found = firstIn(text, FROM_NOW);
  return found && { minutes: minutesOf(found), start: found.start, end: found.end };
}

/** The other way: earlier, or shorter. */
export const negative = ({ minutes, days, months }) =>
  minutes ? { minutes: -minutes } : { days: -days, months: -months };

/** "ביומיים", "בעוד שבוע", "בחצי שעה", "ב-20 דקות", "שעה קדימה": { days, months } or { minutes }, with { start, end }; or null. */
export function findShift(text) {
  const byTime = firstIn(text, ON_BY_TIME) ?? firstIn(text, BY_TIME);
  const found = byTime ?? firstIn(text, ON_BY_DAYS) ?? firstIn(text, BY_DAYS);
  if (!found) return null;
  const by = byTime ? { minutes: minutesOf(byTime) } : inDays(found);
  if (!by) return null;
  return { ...(found.way === 'אחורה' ? negative(by) : by), start: found.start, end: found.end };
}
