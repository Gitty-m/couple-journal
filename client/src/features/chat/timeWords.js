import { NUMBERS, numberOf, phrase, words } from './dateWords.js';

/**
 * Finds the hour in everyday Hebrew: "ב-18:00", "בשעה 6 בערב", "בשמונה וחצי בבוקר", "מחר ב-8". The text has plain quotes and
 * dashes, and no dates any more (`plainText`, `findDates`), so what is left as "ב-8" is an hour.
 */

const NOON = 12;
/** What is said of the hour, and which hours of the clock it may be. */
const PARTS = {
  morning: 'בבוקר|לפנות בוקר|הבוקר',
  noon: 'בצהריים|בצהרים|הצהריים',
  afternoon: 'אחר הצהריים|אחר הצהרים|אחרי הצהריים|אחה"צ|אחהצ',
  evening: 'בערב|הערב',
  night: 'בלילה|הלילה',
};
const ANY_PART = Object.values(PARTS).join('|');
const MORE = { וחצי: 30, ורבע: 15 };
const HOUR_WORDS = `${words(NUMBERS)}|אחת עשרה|אחד עשר|שתים עשרה|שתיים עשרה|שנים עשר`;
const LATE_HOURS = { 'אחת עשרה': 11, 'אחד עשר': 11, 'שתים עשרה': 12, 'שתיים עשרה': 12, 'שנים עשר': 12 };

const partOf = (said) => Object.keys(PARTS).find((part) => PARTS[part].split('|').includes(said));

/** An hour from 1 to 12, on the 24-hour clock, by the part of the day that was said with it. */
function onTheClock(hour, part) {
  if (hour > NOON || !part) return hour;
  if (part === 'morning') return hour;
  if (part === 'noon') return hour < 10 ? hour + NOON : hour;
  if (part === 'night') return hour >= 6 ? (hour + NOON) % 24 : hour; // 10 at night, 12 at night, 2 at night
  return hour === NOON ? NOON : hour + NOON;
}

const asTime = (hour, minutes) => `${String(hour).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;

const HOUR = `(?<hour>\\d{1,2}|${HOUR_WORDS})(?: (?<more>וחצי|ורבע))?`;
const THEN_PART = `(?:,? (?<part>${ANY_PART}))?`;
/** Each way to say it, the most exact first. */
const RULES = [
  phrase(`(?:מ-?|בין (?:ה-?)?|[בל]?-?שעה |[בל]-?)?(?<hour>\\d{1,2}):(?<minutes>[0-5]\\d)${THEN_PART}`, '-'),
  phrase(`[בל]?-?שעה ${HOUR}${THEN_PART}`),
  phrase(`[בל]-?${HOUR},? (?<part>${ANY_PART})`),
  phrase(`(?<partFirst>${ANY_PART}),? ב-?${HOUR}`),
  phrase(`[בל]-?(?<hour>\\d{1,2}|${HOUR_WORDS}) (?<more>וחצי|ורבע)`),
];
/** A number alone ("מחר ב-8"), an hour only where nothing it could count comes after it, or right beside a day. */
const ALONE = { set: phrase('ב-?(?<hour>\\d{1,2})'), move: phrase('[בל]-?(?<hour>\\d{1,2})') };
const NOTHING_COUNTED = /^ *(?:$|[,.?!]|(?:עם|אצל) )/;
/** "עד 20:00", "-20:00", or after "בין" the "ל-20:00". */
const UNTIL = new RegExp(
  `^ ?(?:עד |- ?|ו?ל-?(?=\\d{1,2}:))(?:השעה |שעה )?-?(\\d{1,2}(?::[0-5]\\d)?)${THEN_PART}(?=[\\s,.?!)]|$)`,
);

const isHour = ({ groups }) => hourOf(groups.hour) < 24;
const hourOf = (said) => LATE_HOURS[said] ?? numberOf(said);

function firstMatch(text, dates, isMove) {
  for (const pattern of RULES) {
    const match = [...text.matchAll(pattern)].find(isHour);
    if (match) return match;
  }
  if (!dates.length && !isMove) return null;
  const isNextTo = (from, to) => from <= to && !text.slice(from, to).trim();
  const isBeside = (start, end) => dates.some((day) => isNextTo(day.end, start) || isNextTo(end, day.start));
  return [...text.matchAll(ALONE[isMove ? 'move' : 'set'])].find((match) => {
    const [start, end] = [match.index + match[1].length, match.index + match[0].length];
    return isHour(match) && (NOTHING_COUNTED.test(text.slice(end)) || isBeside(start, end));
  });
}

/**
 * The hour in `said`: { time: "18:00", start, end, other?, until? }, or null. `other`: the same hour on the other half of the
 * day, when what was said may be either. `until`: the hour it ends at, as it was said. `dates` are those found in it
 * (`findDates`): their words aren't an hour, but "הערב" says which half of the day it is. `isMove`: "ל-8" is an hour too, and
 * not eight people.
 */
export function findTime(said, dates = [], { isMove = false } = {}) {
  const blank = (text, { start, end }) => text.slice(0, start) + ' '.repeat(end - start) + text.slice(end);
  const text = dates.reduce(blank, said);
  const match = firstMatch(text, dates, isMove);
  if (!match) return null;

  const { hour: hourSaid, minutes, more, part, partFirst } = match.groups;
  const start = match.index + match[1].length;
  let end = match.index + match[0].length;
  const until = UNTIL.exec(text.slice(end));
  if (until) end += until[0].length;

  const ofTheDay = dates.map(({ words: day }) => partOf(day.replace(/^[בלמ](?=ה)/, ''))).find(Boolean);
  const half = partOf(part ?? partFirst ?? until?.groups.part) ?? ofTheDay;
  const hour = hourOf(hourSaid);
  // "06:00", with its zero, is as written. Otherwise 1 to 6 is after noon: hardly anything is set for 3 at night
  const isEither = !half && hour >= 1 && hour < NOON && !hourSaid.startsWith('0');
  const clock = isEither && hour <= 6 ? hour + NOON : onTheClock(hour, half);
  const inMinutes = Number(minutes ?? MORE[more] ?? 0);
  return {
    time: asTime(clock, inMinutes),
    start,
    end,
    ...(isEither && { other: asTime((clock + NOON) % 24, inMinutes) }),
    ...(until && { until: until[1] }),
  };
}
