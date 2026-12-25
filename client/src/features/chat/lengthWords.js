import { addDays, addMonths } from '../../utils/dates.js';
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
const BY_DAYS = phrase(`ב(?:עוד )?-?${DAYS}`);
const BY_TIME = phrase(`ב(?:עוד )?-?(?:(?<named>${words(MINUTES)})|${COUNT} (?<unit>שעות|דקות))`);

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

/** "לשבוע", "לשלושה ימים": { days, months, start, end }, or null. */
export const findLength = (text) => inDays(firstIn(text, FOR_DAYS));

/** "ביומיים", "בעוד שבוע", "בחצי שעה", "ב-20 דקות": { days, months } or { minutes }, with { start, end }; or null. */
export function findShift(text) {
  const byTime = firstIn(text, BY_TIME);
  if (!byTime) return inDays(firstIn(text, BY_DAYS));
  const { named, count, unit, start, end } = byTime;
  const minutes = named ? MINUTES[named] : numberOf(count) * (unit === 'שעות' ? 60 : 1);
  return { minutes, start, end };
}
