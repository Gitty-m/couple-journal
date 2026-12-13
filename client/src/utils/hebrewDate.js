/**
 * The Hebrew calendar, by arithmetic (the fixed calendar; the day is the one that begins at midnight, not at sunset).
 * Months are numbered from Nisan, as in the Bible: Nisan 1, Tishrei 7, Adar 12. In a leap year 12 is Adar I and 13 is
 * Adar II. The year begins in Tishrei.
 */
export const NISAN = 1;
export const IYAR = 2;
export const SIVAN = 3;
export const TAMMUZ = 4;
export const AV = 5;
export const ELUL = 6;
export const TISHREI = 7;
export const CHESHVAN = 8;
export const KISLEV = 9;
export const TEVET = 10;
export const SHEVAT = 11;
export const ADAR = 12;
export const ADAR_II = 13;

const MONTH_NAMES = {
  [NISAN]: 'ניסן',
  [IYAR]: 'אייר',
  [SIVAN]: 'סיוון',
  [TAMMUZ]: 'תמוז',
  [AV]: 'אב',
  [ELUL]: 'אלול',
  [TISHREI]: 'תשרי',
  [CHESHVAN]: 'חשוון',
  [KISLEV]: 'כסלו',
  [TEVET]: 'טבת',
  [SHEVAT]: 'שבט',
  [ADAR]: 'אדר',
  [ADAR_II]: 'אדר ב׳',
};
const SHORT_MONTHS = [IYAR, TAMMUZ, ELUL, TEVET, ADAR_II];

const DAY_MS = 86_400_000;
/** Day numbers count from 1 January 1970, as a calendar date with no time zone. */
const dayNumber = (date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS;
const fromDayNumber = (number) => new Date(1970, 0, 1 + number);

/** The day number of 1 Tishrei of the year 1. */
const EPOCH = -2_092_590;
const PARTS_IN_DAY = 25_920;

export const isLeapYear = (year) => (7 * year + 1) % 19 < 7;

/** Days until the new moon of Tishrei, moved so that Rosh Hashanah is never on a Sunday, Wednesday or Friday. */
function daysToNewMoon(year) {
  const months = Math.floor((235 * year - 234) / 19);
  const days = 29 * months + Math.floor((12_084 + 13_753 * months) / PARTS_IN_DAY);
  return (3 * (days + 1)) % 7 < 3 ? days + 1 : days;
}

/** The day number of 1 Tishrei. The corrections keep every year at a length the calendar allows. */
function newYear(year) {
  const [before, at, after] = [daysToNewMoon(year - 1), daysToNewMoon(year), daysToNewMoon(year + 1)];
  let correction = 0;
  if (after - at === 356) correction = 2;
  else if (at - before === 382) correction = 1;
  return EPOCH + at + correction;
}

const yearLength = (year) => newYear(year + 1) - newYear(year);

export function monthLength(year, month) {
  if (SHORT_MONTHS.includes(month)) return 29;
  if (month === ADAR) return isLeapYear(year) ? 30 : 29;
  // The two that make a year shorter or longer
  if (month === CHESHVAN) return yearLength(year) % 10 === 5 ? 30 : 29;
  if (month === KISLEV) return yearLength(year) % 10 === 3 ? 29 : 30;
  return 30;
}

/** The months of a year in their order, from Tishrei to Elul. */
function monthsOf(year) {
  const winter = [TISHREI, CHESHVAN, KISLEV, TEVET, SHEVAT, ADAR];
  return [...winter, ...(isLeapYear(year) ? [ADAR_II] : []), NISAN, IYAR, SIVAN, TAMMUZ, AV, ELUL];
}

/** A local Date's { year, month, day } in the Hebrew calendar. */
export function toHebrew(date) {
  const number = dayNumber(date);
  let year = date.getFullYear() + 3761; // From Rosh Hashanah, in autumn
  while (newYear(year) > number) year -= 1;

  let day = number - newYear(year) + 1;
  for (const month of monthsOf(year)) {
    const length = monthLength(year, month);
    if (day <= length) return { year, month, day };
    day -= length;
  }
  throw new Error(`No Hebrew date for ${date}`);
}

/** The local Date of a Hebrew one. The 30th of a month that has 29 days is the 1st of the next. */
export function fromHebrew({ year, month, day }) {
  let number = newYear(year);
  for (const earlier of monthsOf(year)) {
    if (earlier === month) return fromDayNumber(number + day - 1);
    number += monthLength(year, earlier);
  }
  throw new Error(`The Hebrew year ${year} has no month ${month}`);
}

/**
 * When a Hebrew date returns in another year. Adar of an ordinary year is Adar II in a leap one, and both Adars are
 * Adar in an ordinary one. The 30th of a month that is short that year is the 1st of the next.
 */
export function hebrewReturn({ year: first, month, day }, year) {
  const isAdar = month === ADAR_II || (month === ADAR && !isLeapYear(first));
  if (isAdar) return fromHebrew({ year, month: isLeapYear(year) ? ADAR_II : ADAR, day });
  return fromHebrew({ year, month, day });
}

const ONES = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'];
const TENS = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'];
/** 15 and 16, which would otherwise spell a name of God. */
const NOT_A_NAME = { 15: 'טו', 16: 'טז' };
const HUNDREDS = ['', 'ק', 'ר', 'ש', 'ת', 'תק', 'תר', 'תש', 'תת', 'תתק'];

/** A number in Hebrew letters, without its thousands: 3 → "ג׳", 15 → "ט״ו", 5787 → "תשפ״ז". */
export function hebrewNumeral(number) {
  const rest = number % 100;
  const small = NOT_A_NAME[rest] ?? TENS[Math.floor(rest / 10)] + ONES[rest % 10];
  const letters = HUNDREDS[Math.floor((number % 1000) / 100)] + small;
  return letters.length === 1 ? `${letters}׳` : `${letters.slice(0, -1)}״${letters.slice(-1)}`;
}

export const monthName = (year, month) => (month === ADAR && isLeapYear(year) ? 'אדר א׳' : MONTH_NAMES[month]);

/** The other ways to write a month's name. */
const MONTH_SPELLINGS = { סיון: SIVAN, חשון: CHESHVAN, מרחשוון: CHESHVAN, כסליו: KISLEV };

/** The number of a month in that year by its name. Plain "אדר" is the one the holidays are in: Adar II in a leap year. */
export function hebrewMonthNamed(name, year) {
  if (name.startsWith('אדר')) return isLeapYear(year) && !name.includes(' א') ? ADAR_II : ADAR;
  return MONTH_SPELLINGS[name] ?? Number(Object.keys(MONTH_NAMES).find((month) => MONTH_NAMES[month] === name));
}

/** "ג׳ בטבת" */
export function formatHebrewDay(date) {
  const { year, month, day } = toHebrew(date);
  return `${hebrewNumeral(day)} ב${monthName(year, month)}`;
}

/** "ג׳ בטבת תשפ״ז" */
export const formatHebrew = (date) => `${formatHebrewDay(date)} ${hebrewNumeral(toHebrew(date).year)}`;

/** The Hebrew months from one day to another: "כסלו–טבת תשפ״ז", "אלול תשפ״ו – תשרי תשפ״ז" */
export function formatHebrewMonths(start, end) {
  const [from, to] = [toHebrew(start), toHebrew(end)];
  const [first, last] = [from, to].map(({ year, month }) => monthName(year, month));
  if (from.year !== to.year) return `${first} ${hebrewNumeral(from.year)} – ${last} ${hebrewNumeral(to.year)}`;
  return `${first === last ? first : `${first}–${last}`} ${hebrewNumeral(to.year)}`;
}
