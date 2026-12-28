import { HOLIDAYS } from '../../constants/hebrewHolidays.js';
import { addDays, addMonths, startOfWeek } from '../../utils/dates.js';
import { fromHebrew, hebrewMonthNamed, hebrewNumeral, toHebrew } from '../../utils/hebrewDate.js';
import { holidayOn } from '../../utils/holidays.js';

/**
 * Finds dates written in everyday Hebrew: "מחר", "ביום חמישי הבא", "בעוד שבועיים", "ב-12 במרץ", "12.3", "בט״ו בשבט",
 * "בחנוכה". Text here has plain quotes and dashes (`plainText`).
 */

const FRIDAY = 5;
const SATURDAY = 6;
export const MONTHS = [
  'ינואר',
  'פברואר',
  'מרץ|מרס|מארס',
  'אפריל',
  'מאי',
  'יוני',
  'יולי',
  'אוגוסט',
  'ספטמבר',
  'אוקטובר',
  'נובמבר',
  'דצמבר',
];
const WEEKDAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
export const NUMBERS = {
  'אחד|אחת': 1,
  'שניים|שתיים|שני|שתי': 2,
  'שלושה|שלוש': 3,
  'ארבעה|ארבע': 4,
  'חמישה|חמש': 5,
  'שישה|שש': 6,
  'שבעה|שבע': 7,
  שמונה: 8,
  'תשעה|תשע': 9,
  'עשרה|עשר': 10,
};
/** What a length of time is made of: [days, months]. */
export const UNITS = {
  'יום|ימים': [1, 0],
  יומיים: [2, 0],
  'שבוע|שבועות': [7, 0],
  שבועיים: [14, 0],
  'חודש|חודשים': [0, 1],
  חודשיים: [0, 2],
  'חצי שנה': [0, 6],
  'שנה|שנים': [0, 12],
  שנתיים: [0, 24],
};
const HEBREW_MONTHS =
  "ניסן|אייר|סיוון|סיון|תמוז|אב|אלול|תשרי|מרחשוון|חשוון|חשון|כסלו|כסליו|טבת|שבט|אדר(?: [אב]'?(?= |$))?";

export const words = (table) => Object.keys(table).join('|');
export const valueOf = (table, word) => table[Object.keys(table).find((key) => key.split('|').includes(word))];
export const numberOf = (word) => (/^\d+$/.test(word) ? Number(word) : valueOf(NUMBERS, word));

/** The text with nothing where `said` ({ start, end }) was, so that every other word stays in its place. */
export const blank = (text, { start, end }) => text.slice(0, start) + ' '.repeat(end - start) + text.slice(end);

export const plainText = (text) =>
  text
    .replace(/[״“”„]/g, '"')
    .replace(/[׳’‘`]/g, "'")
    .replace(/[־–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();

/** A whole phrase: between spaces, or beside a comma or the end of a sentence. `also`: what else may come right after it. */
export const phrase = (source, also = '') => new RegExp(`(^|[\\s,(])(?:${source})(?=[\\s,.?!)${also}]|$)`, 'g');

const validDate = (year, month, day) => {
  const date = new Date(year, month, day);
  return date.getMonth() === month && date.getDate() === day ? date : null;
};

/** With no year: the next time that day comes, or with `past` the last time it did. */
function nearest(today, past, dateIn) {
  const year = today.getFullYear();
  const years = past ? [year, year - 1, year - 2, year - 3, year - 4] : [year, year + 1, year + 2, year + 3, year + 4];
  return years.map(dateIn).find((date) => date && (past ? date <= today : date >= today)) ?? null;
}

function dayOfYear({ day, month, year }, { today, past }) {
  const full = year && (year.length === 2 ? 2000 + Number(year) : Number(year));
  if (full) return validDate(full, month, Number(day));
  return nearest(today, past, (y) => validDate(y, month, Number(day)));
}

/** "חמישי" is the next one, never today; with `past`, the last one. */
function weekdayFrom(today, weekday, past) {
  const ahead = (weekday - today.getDay() + 7) % 7 || 7;
  return addDays(today, past ? ahead - 7 || -7 : ahead);
}

/** The first day of a holiday's next return, or of its last one. */
function holidayDate(name, { today, past }) {
  const step = past ? -1 : 1;
  for (let i = 0; i < 400; i++) {
    const date = addDays(today, i * step);
    if (plainText(holidayOn(date) ?? '') !== name) continue;
    // In the middle of it, or arriving at it from its end
    let first = date;
    while (plainText(holidayOn(addDays(first, -1)) ?? '') === name) first = addDays(first, -1);
    return first;
  }
  return null;
}

const dayNumbers = new Map(
  Array.from({ length: 30 }, (_, i) => [plainText(hebrewNumeral(i + 1)).replace(/["']/g, ''), i + 1]),
);

function hebrewDate({ day, month }, { today, past }) {
  const number = dayNumbers.get(day.replace(/["']/g, ''));
  if (!number) return null;
  const { year } = toHebrew(today);
  const dates = [year - 1, year, year + 1].map((y) =>
    fromHebrew({ year: y, month: hebrewMonthNamed(month, y), day: number }),
  );
  return past ? dates.findLast((date) => date <= today) : dates.find((date) => date >= today);
}

/** The next time a holiday of this name comes, or the one that goes on now: { from, to }, or null. */
export function nextHoliday(name, today) {
  const from = holidayDate(name, { today, past: false });
  return from && { from, to: lastOfHoliday(from) };
}

/** The same, of the one that begins in `year`. */
export function holidayOf(name, year) {
  const first = nextHoliday(name, new Date(year, 0, 1));
  return first && first.from.getFullYear() < year ? nextHoliday(name, addDays(first.to, 1)) : first; // חנוכה, over January 1
}

/** The last day of the holiday that is on this day, or the day itself when there is none. */
export function lastOfHoliday(day) {
  const name = holidayOn(day);
  let last = day;
  while (name && holidayOn(addDays(last, 1)) === name) last = addDays(last, 1);
  return last;
}

export const holidayNames = HOLIDAYS.map(({ name }) => plainText(name)).sort((a, b) => b.length - a.length);

/** Each way to write a date, the most exact first. `date` gets the named groups of its pattern. */
const RULES = [
  {
    pattern: phrase('(?:[בלמ]?ה?-?)(?<day>\\d{1,2})[./](?<month>\\d{1,2})(?:[./](?<year>\\d{4}|\\d{2}))?'),
    date: ({ month, ...rest }, context) => dayOfYear({ ...rest, month: Number(month) - 1 }, context),
  },
  {
    pattern: phrase(`(?:[בלמ]?ה?-?)(?<day>\\d{1,2}) ?[בל]?-?(?<month>${MONTHS.join('|')})(?:,? ?ב?-?(?<year>\\d{4}))?`),
    date: ({ month, ...rest }, context) =>
      dayOfYear({ ...rest, month: MONTHS.findIndex((names) => names.split('|').includes(month)) }, context),
  },
  {
    pattern: phrase('[בל]?-?(?<day>\\d{1,2}) [לב]חודש'),
    date: ({ day }, { today, past }) => {
      const here = validDate(today.getFullYear(), today.getMonth(), Number(day));
      if (here && (past ? here <= today : here >= today)) return here;
      const there = addMonths(new Date(today.getFullYear(), today.getMonth(), 1), past ? -1 : 1);
      return validDate(there.getFullYear(), there.getMonth(), Number(day));
    },
  },
  {
    pattern: phrase(`[בל]?-?(?<day>[א-ל]["']?[א-ט]?'?) ב?(?<month>${HEBREW_MONTHS})`),
    date: hebrewDate,
    hebrew: true,
  },
  {
    pattern: phrase('ב?ליל הסדר'),
    date: (_, context) => addDays(holidayDate('פסח', { ...context, today: addDays(context.today, 1) }), -1),
  },
  {
    pattern: phrase(`(?:ב(?<eve>ערב )?|(?<eveToo>ערב ))(?<name>${holidayNames.join('|')})(?! הקרובים)`),
    date: ({ eve, eveToo, name }, context) => {
      const date = holidayDate(name, context);
      return date && addDays(date, eve || eveToo ? -1 : 0);
    },
  },
  {
    pattern: phrase(`(?:ב|ל)?שבוע הבא,? (?:ב|ל)?(?:יום )?(?<weekday>${WEEKDAYS.join('|')})`),
    date: ({ weekday }, { today }) => addDays(startOfWeek(today), 7 + WEEKDAYS.indexOf(weekday)),
  },
  {
    pattern: phrase(`(?:ב|ל|של )?(?:יום )?(?<weekday>${WEEKDAYS.join('|')}) (?:ב|של ה?)?שבוע הבא`),
    date: ({ weekday }, { today }) => addDays(startOfWeek(today), 7 + WEEKDAYS.indexOf(weekday)),
  },
  {
    pattern: phrase(
      `(?:(?:[בלמה]|של |מיום |בין )?יום (?:(?<weekday>${WEEKDAYS.join('|')})|(?<letter>[א-ו])')|(?:[בל]|של )(?<short>${WEEKDAYS.join('|')})|(?:מ|בין )(?<from>${WEEKDAYS.join('|')})(?= (?:עד |ל))|(?:ב?מוצאי |(?<=עד ))(?<till>${WEEKDAYS.join('|')})|(?<bare>${WEEKDAYS.join('|')})(?= ה(?:קרוב|קרובה|בא|באה)))(?: (?:(?<last>שעבר|שעברה|האחרון|האחרונה)|הקרוב|הקרובה|הזה|הזאת|הבא|הבאה))?`,
    ),
    date: ({ weekday, letter, short, from, till, bare, last }, { today, past }) =>
      weekdayFrom(
        today,
        letter ? 'אבגדהו'.indexOf(letter) : WEEKDAYS.indexOf(weekday ?? short ?? from ?? till ?? bare),
        past || Boolean(last),
      ),
  },
  // Not "ארוחת הערב", "כל היום"
  { pattern: phrase('(?<!(?:ארוח(?:ת|ות)|כל) )(?:[לבמ]|מה|של )?(?:היום|הערב|הלילה)'), date: (_, { today }) => today },
  { pattern: phrase('(?:[לבמ]|של )?מחרתיים'), date: (_, { today }) => addDays(today, 2) },
  { pattern: phrase('(?:[לבמ]|של )?מחר'), date: (_, { today }) => addDays(today, 1) },
  { pattern: phrase('(?:מ|של )?(?:אתמול|אמש)'), date: (_, { today }) => addDays(today, -1) },
  { pattern: phrase('(?:מ|של )?שלשום'), date: (_, { today }) => addDays(today, -2) },
  {
    pattern: phrase(`(?<way>[בל]?עוד|לפני)(?: כ?-?(?<count>\\d{1,3}|${words(NUMBERS)}))? (?<unit>${words(UNITS)})`),
    date: ({ way, count, unit }, { today }) => {
      const times = (count ? numberOf(count) : 1) * (way === 'לפני' ? -1 : 1);
      const [days, months] = valueOf(UNITS, unit);
      return addDays(addMonths(today, months * times), days * times);
    },
  },
  {
    pattern: phrase('(?:[בל]סוף השבוע|סוף השבוע|[בל]סוף שבוע|[בל]?סופ"?ש)(?: (?<next>הבא)| הזה| הקרוב)?'),
    date: ({ next }, { today }) => addDays(weekendOf(today)[0], next ? 7 : 0),
  },
];

/** This week's Friday and Saturday. On Saturday only what is left of it. */
function weekendOf(today) {
  const sunday = startOfWeek(today);
  return [addDays(sunday, today.getDay() === SATURDAY ? SATURDAY : FRIDAY), addDays(sunday, SATURDAY)];
}

/** "מ-3 עד 7 בפברואר", "3-7.2": the month is said once, for both. Gives each its own. */
const SHARED_MONTH = new RegExp(
  `(^|[\\s,])(?<from>מ-?ה?-?|[בל]-?ה?-?|בין ה?-?)?(?<first>\\d{1,2})(?<to> ?- ?| עד ה?-?| ל-?ה?-?| ו-?)(?<last>\\d{1,2})(?<month> ?[בל]?-?(?:${MONTHS.join('|')})|[./]\\d{1,2}(?:[./]\\d{2,4})?)(?=[\\s,.?!]|$)`,
  'g',
);
/** "3.2-7.2", "28 בינואר - 3 בפברואר": from one whole date to another. */
const DASHED = new RegExp(
  `((?:${MONTHS.join('|')})|[./]\\d{1,4}) ?- ?(?=\\d{1,2}(?:[./]\\d| ?[בל]?-?(?:${MONTHS.join('|')})))`,
  'g',
);
/** `isMove`: "מ-3 ל-7 בפברואר" is from one day to another, and not all the days between. */
export const spellOut = (text, { isMove = false } = {}) =>
  text.replace(DASHED, '$1 עד ').replace(SHARED_MONTH, (all, before, ...rest) => {
    const { from, first, to, last, month } = rest.at(-1);
    if (isMove && from?.startsWith('מ') && to.startsWith(' ל')) return `${before}מ-${first}${month} ל-${last}${month}`;
    return Number(first) < Number(last) ? `${before}ב-${first}${month} עד ${last}${month}` : all;
  });

const UNTIL = /(?:^|\s)(ו?עד (?:ה-?)?)$/;
/** "טסים ביום חמישי וחוזרים ביום ראשון", "מ-3 בפברואר, חזרה ב-7 בפברואר". */
const BACK = /(?:^|[\s,])(ו?(?:חוזרים|חוזרות|חוזר|חוזרת|נחזור|חזרה|חזור)(?: הביתה)? )$/;

/**
 * The date a stretch ends on ("עד יום שישי", "וחוזרים ביום ראשון", or the second of "מ... ל..."): `isEnd`, with the word that says so.
 * `isTo`: said with "ל", which may also be where something moves to.
 */
function markEnds(text, dates) {
  const isWeekday = new RegExp(WEEKDAYS.join('|'));
  return dates.map((said, i) => {
    const from = dates[i - 1];
    const until = UNTIL.exec(text.slice(0, said.start)) ?? (from && BACK.exec(text.slice(from.end, said.start)));
    const isTo =
      /^(?:מ|בין )/.test(from?.words) && said.words.startsWith('ל') && !text.slice(from.end, said.start).trim();
    if (!until && !isTo) return said;
    // "מיום ראשון עד יום שלישי": the one after it
    const date = from && said.date <= from.date && isWeekday.test(said.words) ? addDays(said.date, 7) : said.date;
    return { ...said, date, start: said.start - (until?.[1].length ?? 0), isEnd: true, ...(!until && { isTo: true }) };
  });
}

/**
 * The dates in a text, in their order: { date, start, end, words, hebrew, isEnd? }, where `start` and `end` say where the
 * words are. A day with no year is the next one, or with `past` the last one.
 */
export function findDates(text, { today, past = false }) {
  const found = [];
  for (const { pattern, date: resolve, hebrew = false } of RULES) {
    for (const match of text.matchAll(pattern)) {
      const start = match.index + match[1].length;
      const end = match.index + match[0].length;
      if (found.some((other) => start < other.end && end > other.start)) continue;
      const date = resolve(match.groups ?? {}, { today, past });
      if (date) found.push({ date, start, end, words: text.slice(start, end), hebrew });
    }
  }
  return markEnds(
    text,
    found.sort((a, b) => a.start - b.start),
  );
}

const monthRange = (year, month) => [new Date(year, month, 1), new Date(year, month + 1, 0)];

/** Each way to ask about more than a day. */
const RANGES = [
  {
    pattern: phrase('[בל]?(?:ה)?(?:סוף השבוע|סוף שבוע|סופ"?ש)(?: (?<next>הבא)| הזה| הקרוב)?'),
    range: ({ next }, today) => weekendOf(today).map((day, i) => (next ? addDays(startOfWeek(today), 12 + i) : day)),
  },
  {
    pattern: phrase('[בל]?שבוע הבא'),
    range: (_, today) => [addDays(startOfWeek(today), 7), addDays(startOfWeek(today), 13)],
  },
  { pattern: phrase('[בל]?(?:השבוע|שבוע הקרוב)'), range: (_, today) => [today, addDays(startOfWeek(today), 6)] },
  { pattern: phrase('[בל]?חודש הבא'), range: (_, today) => monthRange(today.getFullYear(), today.getMonth() + 1) },
  {
    pattern: phrase('[בל]?(?:החודש|חודש הקרוב)'),
    range: (_, today) => [today, monthRange(today.getFullYear(), today.getMonth())[1]],
  },
  {
    pattern: phrase(`(?:ב|של |מ)(?:חודש )?(?<month>${MONTHS.join('|')})`),
    range: ({ month }, today) => {
      const index = MONTHS.findIndex((names) => names.split('|').includes(month));
      const year = today.getFullYear() + (index < today.getMonth() ? 1 : 0);
      return monthRange(year, index);
    },
  },
];

/** "השבוע", "בסוף השבוע הבא", "באפריל": { from, to, start, end }, or null. */
export function findRange(text, today) {
  for (const { pattern, range } of RANGES) {
    const match = [...text.matchAll(pattern)][0];
    if (!match) continue;
    const [from, to] = range(match.groups ?? {}, today);
    return { from, to, start: match.index + match[1].length, end: match.index + match[0].length };
  }
  return null;
}
