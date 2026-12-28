import { addDays, isSameDay, startOfToday } from '../../utils/dates.js';
import { findDates, plainText } from './dateWords.js';
import { findFromNow } from './lengthWords.js';
import { findTime, hourIn } from './timeWords.js';

const ROUND_MS = 5 * 60_000;

const timeNow = () => new Date().toTimeString().slice(0, 5);

/** So many minutes from now, on a round one: "בעוד שעתיים" at 17:58 is 20:00. */
function fromNow(minutes) {
  const when = new Date(Math.round((Date.now() + minutes * 60_000) / ROUND_MS) * ROUND_MS);
  const time = when.toTimeString().slice(0, 5);
  when.setHours(0, 0, 0, 0);
  return { date: when, hour: { time } };
}

/**
 * A day and an hour as they were meant, now: "היום ב-8" in the afternoon is 20:00, and "הלילה ב-2" is already tomorrow.
 * Both as they are when that can't be told, and `hour` may be null.
 */
export function timely(date, hour) {
  if (hour?.fromNow) return fromNow(hour.fromNow);
  const isOver = hour?.time && date && isSameDay(date, startOfToday()) && hour.time <= timeNow();
  if (!isOver) return { date, hour };
  if (hour.isAfterMidnight) return { date: addDays(date, 1), hour };
  const { other, ...rest } = hour;
  return { date, hour: other > timeNow() ? { ...rest, time: other } : hour };
}

/** A day, an hour or both, as an answer to "מתי?": { date, hebrew, hour }, or null. With no day, the next time it's that hour. */
export function readWhen(input) {
  const text = plainText(input);
  const today = startOfToday();
  const later = findFromNow(text);
  if (later) return fromNow(later.minutes);
  const found = [text, `ב${text}`].map((words) => [words, findDates(words, { today })]); // Also "שבת" by itself
  const [words, dates] = found.find(([, days]) => days.length) ?? found[0];
  const hour = findTime(words, dates, { isMove: true }) ?? findTime(`ב-${words}`, dates, { isMove: true }); // Also "8"
  if (dates.length) return { ...dates[0], hour };
  if (!hour) return null;
  const said = timely(today, hour);
  return said.hour.time > timeNow() ? said : { ...said, date: addDays(today, 1) };
}

/** Whether what was written is a request by itself, and not an answer to a question. */
const isNewRequest = (command) => command && (command.action !== 'add' || (command.title && !command.unsure));

const FILLER =
  '(?:נראה לי|אם|אפשר|אולי|עדיף|נגיד|בערך|כנראה|בטח|ש?(?:יהיה|זה)|הכי טוב|טוב|מתאים|מתאימה|לי|לנו|בוא|בואי|נעשה|נקבע|תקבע|תקבעי|אז|כן|לא|יותר|מאוחר|מוקדם|בצהריים|בערב|בבוקר)';
const isFiller = (title) => new RegExp(`^(?:${FILLER}(?=\\s|$)\\s*)*$`).test(title);

/**
 * What was written after "מתי?", given to `then` as { date, hour }. "ארוחה אצל ההורים ביום שישי" has a day in it too, but
 * may be something else to set: then it's asked which. Null when it isn't an answer.
 */
function readAnswer(input, command, answer, then) {
  const said = isNewRequest(command) ? null : readWhen(input);
  if (!said) return null;
  if (!answer || command?.action !== 'add' || isFiller(command.title)) return then(said);
  return {
    text: `"${command.title}" זה משהו חדש לקבוע?`,
    buttons: [
      { label: 'כן, משהו חדש', run: () => answer({ ...command, unsure: false }) },
      { label: 'לא, זה התאריך', run: () => then(said) },
    ],
  };
}

/** Asks for the day. The usual ones are buttons, and anything written is read as a date. */
export function askWhen(text, then) {
  const today = startOfToday();
  const choices = [
    ['מחר', addDays(today, 1)],
    ['ביום שישי', addDays(today, (5 - today.getDay() + 7) % 7 || 7)],
    ['בעוד שבוע', addDays(today, 7)],
  ];
  return { ...askFor(text, then), buttons: choices.map(([label, date]) => ({ label, run: () => then({ date }) })) };
}

/** The same with no buttons: `then` gets { date, hour }, as they were written. */
export const askFor = (text, then) => ({
  text,
  next: (input, command, answer) => readAnswer(input, command, answer, then),
});

/** Asks only for the hour, when a part of the day was said ("בערב"; `part` as in findDayPart): `then` gets { time }. */
export const askHourIn = ({ part, words }, then) => ({
  text: `באיזו שעה ${words}?`,
  next: (input, command, answer) =>
    readAnswer(input, command, answer, ({ hour }) => (hour?.time ? then({ time: hourIn(part, hour).time }) : null)),
});
