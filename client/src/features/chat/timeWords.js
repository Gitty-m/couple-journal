import { blank, phrase, words } from './dateWords.js';
import { DAYTIME, EVENING, any } from './vocabulary.js';

/**
 * Finds the hour in everyday Hebrew: "ב-18:00", "בשעה 6 בערב", "בשמונה וחצי בבוקר", "ברבע לשמונה", "מחר ב-8". The text has
 * plain quotes and dashes (`plainText`).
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
const NIGHT = 6;
/** Of the hours that may be either, those that an evening out is at. */
const EVENING_UNTIL = 10;
/** The minutes after the hour, the longer names first. */
const MORE = {
  'ועשרים וחמש': 25,
  'ועשרים וחמישה': 25,
  ועשרים: 20,
  ועשר: 10,
  ועשרה: 10,
  וחמישה: 5,
  וארבעים: 40,
  וחמישים: 50,
  וחצי: 30,
  ורבע: 15,
};
const MORE_WORD = `(?<more>${words(MORE)})(?: דקות)?`;
/** The minutes before it: "בעשרה לשמונה". */
const LESS = { רבע: 15, חמישה: 5, עשרה: 10, עשרים: 20 };
/** As hours are said, and not as people or things are counted ("ערב בשניים"). */
const HOURS = {
  'אחת עשרה': 11,
  'שתים עשרה': 12,
  'שתיים עשרה': 12,
  אחת: 1,
  שתיים: 2,
  שלוש: 3,
  ארבע: 4,
  חמש: 5,
  שש: 6,
  שבע: 7,
  שמונה: 8,
  תשע: 9,
  עשר: 10,
};
const hourOf = (said) => HOURS[said] ?? Number(said);
const partOf = (said) => Object.keys(PARTS).find((part) => PARTS[part].split('|').includes(said));

/** An hour from 1 to 12, on the 24-hour clock, by the part of the day that was said with it. */
function onTheClock(hour, part) {
  if (hour > NOON || !part) return hour;
  if (part === 'morning') return hour;
  if (part === 'noon') return hour < 10 ? hour + NOON : hour;
  if (part === 'night') return hour >= 6 ? (hour + NOON) % 24 : hour; // 10 at night, 12 at night, 2 at night
  return hour === NOON ? NOON : hour + NOON;
}

const asTime = (inMinutes) => {
  const minutes = (inMinutes + 24 * 60) % (24 * 60);
  return [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, '0')).join(':');
};

const HOUR_WORD = `\\d{1,2}|${words(HOURS)}`;
const HOUR = `(?<hour>${HOUR_WORD})(?: ${MORE_WORD})?`;
/** "אחרי 18:00", "בסביבות 8 בערב": at that hour. */
const ABOUT = '(?:אחרי|לפני|לקראת|סביב|בערך|ב?סביבות) ';
const THEN_PART = `(?:,? (?<part>${ANY_PART}))?`;
/** Each way to say it, the most exact first. A dot is an hour only where it isn't a date ("ב-20.30"): those are taken first. */
const RULES = [
  phrase(
    `(?:${ABOUT})?(?:מ-?|של (?:ה?שעה )?|בין (?:ה-?)?|[בל]?-?ה?שעה |[בל][- ]?)?(?<hour>\\d{1,2}):(?<minutes>[0-5]\\d)${THEN_PART}`,
    '-',
  ),
  phrase(`(?:${ABOUT})?(?:[בל]?-?ה?שעה |[בל][- ]?)(?<hour>\\d{1,2})\\.(?<minutes>[0-5]\\d)${THEN_PART}`),
  phrase(`(?:[בל]?-?(?<less>רבע)|ב-?(?<lessToo>חמישה|עשרה|עשרים)) ל-?(?<beforeHour>${HOUR_WORD})${THEN_PART}`),
  phrase(`(?:${ABOUT})?[בל]?-?ה?שעה ${HOUR}${THEN_PART}`),
  phrase(`(?:${ABOUT})?(?:[בלמ][- ]?)?${HOUR},? (?<part>${ANY_PART})`),
  phrase(`(?<partFirst>${ANY_PART}),? ב-?${HOUR}`),
  phrase(`[בל][- ]?(?<hour>${HOUR_WORD}) ${MORE_WORD}`),
];
/** "מ-4 עד 7", with a day. */
const FROM_TO = phrase(`(?:מ-?|בין )(?<hour>${HOUR_WORD})(?= ?(?:עד |- ?)\\d{1,2}(?:[\\s,.?!)]|$))`, '-');
/** An hour alone ("מחר ב-8"), only where nothing it could count comes after it, or right beside a day. */
const ALONE = { set: phrase(`ב[- ]?(?<hour>${HOUR_WORD})`), move: phrase(`(?:[בלמ][- ]?|של )(?<hour>${HOUR_WORD})`) };
const NOTHING_COUNTED = /^ *(?:$|[,.?!]|(?:עם|אצל) )/;
/** "עד 20:00", "-20:00", or after "בין" the "ל-20:00", which when something moves is where it goes. */
const untilWord = (isMove) =>
  new RegExp(
    `^ ?(?:עד |- ?${isMove ? '' : '|ו?ל-?(?=\\d{1,2}:)'})(?:השעה |שעה )?-?(\\d{1,2}(?:[:.][0-5]\\d)?)${THEN_PART}(?=[\\s,.?!)]|$)`,
  );
const UNTIL = { set: untilWord(false), move: untilWord(true) };

/** "מחר בערב", with no hour: { part, words ("בערב"), start, end }, or null. Not "ערב רומנטי". */
export function findDayPart(said, dates = [], { isMove = false } = {}) {
  const only = dates.reduce(blank, said);
  // Where it moves to: "לערב"
  const text = isMove ? only.replace(/(^|\s)ל(?=(?:בוקר|צהריים|ערב|לילה)(?:\s|$))/g, '$1ב') : only;
  const [match] = text.matchAll(
    phrase(`(?:${ANY_PART.replaceAll('|הערב', '').replaceAll('|הלילה', '')})(?! ?(?:רומנטי|זוגי))`),
  );
  if (!match) return null;
  const start = match.index + match[1].length;
  const end = match.index + match[0].length;
  const words = text.slice(start, end);
  return { part: partOf(words), words, start, end };
}

/** An hour that may be either ("ב-8"), by the part of the day that was said before it. */
export function hourIn(part, { other, ...hour }) {
  const isLate =
    part !== 'morning' && !(part === 'noon' && [hour.time, other].some((time) => /^1[01]:/.test(time ?? '')));
  return other && hour.time >= '12:00' !== isLate ? { ...hour, time: other } : hour;
}

const isHour = ({ groups }) => hourOf(groups.hour ?? groups.beforeHour) < 24;

function firstMatch(text, dates, isMove) {
  for (const pattern of dates.length ? [...RULES, FROM_TO] : RULES) {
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

/** "עד 7" after 16:00 is 19:00, and "עד 1" after 23:30 is 01:00, after midnight: the first such hour after `clock`. */
function untilTime(said, clock) {
  const [hour, minutes = 0] = said.split(/[:.]/).map(Number);
  const later = hour < NOON && hour <= clock ? hour + NOON : hour;
  return asTime((later > clock ? later : hour) * 60 + minutes);
}

/** Where the hour's words are in `text`, with "עד 9" after them when it was said (`until`). */
function placeOf(match, text, isMove) {
  const start = match.index + match[1].length;
  let end = match.index + match[0].length;
  const until = UNTIL[isMove ? 'move' : 'set'].exec(text.slice(end));
  if (until) end += until[0].length;
  return { start, end, until };
}

/**
 * The hour on the clock that `said` ("8", "06") means, in `half` of the day when that was said. Otherwise "06:00", with
 * its zero, is as written, and 1 to 6 is after noon: hardly anything is set for 3 at night. A film at 8 is in the
 * evening (`isEvening`). `isEither`: it may be either half, so the other one goes with it.
 */
function clockOf(said, half, isEvening) {
  const hour = hourOf(said);
  const isEither = !half && hour >= 1 && hour < NOON && !said.startsWith('0');
  const isLate = isEither && hour <= (isEvening ? EVENING_UNTIL : NIGHT);
  return { clock: isLate ? hour + NOON : onTheClock(hour, half), isEither };
}

/** Minutes from midnight, at `clock` and the minutes that were said: "רבע ל-8", "8 וחצי", "8:20". */
function minutesOf(clock, { beforeHour, less, lessToo, minutes, more }) {
  return clock * 60 + (beforeHour ? -LESS[less ?? lessToo] : Number(minutes ?? MORE[more] ?? 0));
}

/** The first hour in `text`, where the dates are already blank. `dayPart`: the part of the day that they said. */
function readTime(text, dates, { isMove, dayPart }) {
  const match = firstMatch(text, dates, isMove);
  if (!match) return null;
  const { groups } = match;
  const { start, end, until } = placeOf(match, text, isMove);
  const half = partOf(groups.part ?? groups.partFirst ?? until?.groups.part) ?? dayPart;
  const isEvening = any(text, EVENING) && !any(text, DAYTIME);
  const { clock, isEither } = clockOf(groups.hour ?? groups.beforeHour, half, isEvening);
  const inMinutes = minutesOf(clock, groups);
  return {
    time: asTime(inMinutes),
    start,
    end,
    ...(isEither && { other: asTime(inMinutes + NOON * 60) }),
    ...(until && { until: untilTime(until[1], clock) }),
    ...(half === 'night' && clock < NIGHT && { isAfterMidnight: true }),
  };
}

/**
 * The hour in `said`: { time: "18:00", cut, other?, until?, from?, isAfterMidnight? }, or null. `cut`: where its words are.
 * `other`: the same hour on the other half of the day, when what was said may be either. `until`: the hour it ends at. `isAfterMidnight`: "ב-2 בלילה", so "הלילה" it's already the next day.
 * `dates` are those found in it (`findDates`): their words aren't an hour, but "הערב" says which half of the day it is.
 * `isMove`: "ל-8" is an hour too, and not eight people; of two, it goes to the last one, and `from` is the one it's at now.
 */
export function findTime(said, dates = [], { isMove = false } = {}) {
  const dayPart = dates.map(({ words: day }) => partOf(day.replace(/^[בלמ](?=ה)/, ''))).find(Boolean);
  const text = dates.reduce(blank, said);
  const one = readTime(text, dates, { isMove, dayPart });
  const another = one && isMove && readTime(blank(text, one), dates, { isMove, dayPart });
  if (!one) return null;
  const [first, last] = another && another.start < one.start ? [another, one] : [one, another];
  const placed = ({ start, end, ...hour }, cut) => ({ ...hour, cut });
  if (!last) return placed(first, [first]);
  return { ...placed(last, [first, last]), from: first.time };
}
