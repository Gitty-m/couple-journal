import { blank } from './dateWords.js';
import { DAYS, findLength, findShift, negative } from './lengthWords.js';
import { subjectOf } from './subject.js';
import { QUESTION, VERBS, any } from './vocabulary.js';

/**
 * The rules of understand.js for changing an event that is there: when it is, and until when. The commands are
 * { action: 'move', title, date, type, to, until?, hour?, by? } and
 * { action: 'stretch', title, date, type, until?, untilDay?, length?, by?, isOff? }. `date`: the day it's on now, when it was said. `by`:
 * how much later (or earlier, below zero) it moves, as { days, months } or { minutes }. `hour.time` null: with no hour any more.
 * `toNextWeek`: to the same weekday of next week. `isStart`: its first day moves and its last one stays. `isOff`: with no last day. `untilDay`: "עד ה-9".
 * `part`: the part of the day it moves to, with no hour ("לשבת בצהריים"). `orAdd`: what to propose setting ({ title, date }) when nothing like it is there.
 */

const ANOTHER_HOUR = 'לשעה (?:אחרת|מאוחרת(?: יותר)?|מוקדמת(?: יותר)?)';
const ANOTHER_DAY = 'ל(?:יום|תאריך|מועד) אחר|לחודש הבא';
const NEXT_WEEK = 'לשבוע הבא';
const THE_START = 'ה?(?:תחילת|התחלת|התחלה|תחילה|יום הראשון)';
const THE_HOUR = 'ה?שעה';
const THE_END = '(?:ה?תאריך )?ה?(?:סיום|סוף)';

/** The name of the event in "השעה של הקניות", "תאריך הסיום של החופשה", "השעה מהקניות". */
/** "לחופשה באילת", that something is added to: "החופשה באילת". */
const toIt = (title) => title.replace(/^ל-?ה?/, 'ה');
const ofIt = (title, what) => title.replace(new RegExp(`^${what}(?: של)?(?: מ(?=ה)| |$)`), '');

/** "תוריד את השעה מהקניות": only its hour goes, and not the event. */
export function removeHour({ text, dates, first, type }) {
  if (!any(text, VERBS.remove) || !any(text, `(?:את )?${THE_HOUR}`)) return;
  const title = ofIt(subjectOf(text, { cut: dates, drop: [VERBS.remove] }), THE_HOUR);
  return { action: 'move', title, date: first?.date ?? null, type, to: null, hour: { time: null } };
}

/** "תוריד את תאריך הסיום של החופשה": it's on its first day alone. */
export function removeEnd({ text, type }) {
  if (!any(text, VERBS.remove) || !any(text, `(?:את )?${THE_END}`)) return;
  const title = ofIt(subjectOf(text, { drop: [VERBS.remove] }), THE_END);
  return { action: 'stretch', title, date: null, type, isOff: true };
}

/** "תוסיף לקניות של מחר שעה 18:00", and not "תוסיף פגישה בשעה 18:00". */
export function addHour({ text, dates, first, type, hour }) {
  if (!hour || !any(text, VERBS.addTo) || !any(text, `(?:את )?${THE_HOUR}`)) return;
  const title = subjectOf(text, { cut: [...dates, ...hour.cut], drop: [VERBS.addTo] });
  if (/^ל-?\S/.test(title))
    return { action: 'move', title: toIt(title), date: first?.date ?? null, type, to: null, hour };
}

const ADD_MORE = new RegExp(`^(?:\\S+ )?(?:${VERBS.addTo}) (?<title>ל\\S.*) (?:עוד )(?=${DAYS}$)`);
const MORE_DAYS = new RegExp(`^(?:\\S+ )?(?:${VERBS.add}) (?:עוד )?(?=${DAYS} ל)`);
/** "תוסיף עוד יום לחופשה", and not "תוסיף יום הולדת". */
export function addDaysTo({ text, type }) {
  const added = ADD_MORE.exec(text); // "תוסיף לחופשה עוד יום"
  if (added) {
    const more = findShift(`ב${text.slice(added[0].length)}`);
    return more && { action: 'stretch', title: toIt(added.groups.title), date: null, type, by: more };
  }
  if (type !== 'trip' || !MORE_DAYS.test(text)) return;
  const rest = `ב${text.replace(MORE_DAYS, '')}`; // As in "להאריך ביום"
  const by = findShift(rest);
  return by && { action: 'stretch', title: toIt(subjectOf(rest, { cut: [by] })), date: null, type, by };
}

/** "החופשה מסתיימת ב-9 בפברואר": of what is there already. */
export function ends({ text, dates, type, asked }) {
  const day = dates.at(-1);
  const isEnding = /^ה\S.* (?:מסתיי(?:ם|מת|מים)|נגמר(?:ת|ים)?|תסתיים|יסתיים|תיגמר|ייגמר) /.test(text);
  if (asked || !isEnding || !day || any(text, QUESTION)) return;
  const drop = ['מסתיי(?:ם|מת|מים)|נגמר(?:ת|ים)?|תסתיים|יסתיים|תיגמר|ייגמר'];
  const title = subjectOf(text, { cut: dates, drop });
  const orAdd = { title: subjectOf(text, { cut: dates }), date: day.date };
  return { action: 'stretch', title, date: null, type, until: day.date, orAdd };
}

/** "עד ה-9": a day with no month, of the month that the event is in. */
function readBareDay(text, dates) {
  const said = dates.length ? null : /(?:^|\s)(עד ה-?(\d{1,2}))(?=[ .!?]*$)/.exec(text);
  const day = Number(said?.[2]);
  if (!(day >= 1 && day <= 31)) return null;
  const start = said.index + said[0].length - said[1].length;
  return { day, start, end: said.index + said[0].length };
}

/** "תאריך את החופשה עד 9 בפברואר", "תקצר את החופשה ביום", "תשנה את הסיום של החופשה ל-9 בפברואר". */
export function stretch({ text, dates, type, hour, asked }) {
  const isEnd = any(text, `(?:את )?${THE_END}`) && any(text, `${VERBS.change}|${VERBS.move}|${VERBS.add}`);
  const shorter = any(text, VERBS.shorten);
  if ((asked && !isEnd) || !(isEnd || shorter || any(text, VERBS.extend))) return;
  const bareDay = readBareDay(text, dates);
  if (hour && !dates.length && !bareDay) return null; // An hour that something ends at isn't kept
  const by = findShift(text);
  const days = by ? dates.filter((said) => said.start >= by.end || said.end <= by.start) : dates; // "בעוד יומיים"
  const until = days.at(-1);
  const length = until || by ? null : findLength(text);
  const title = subjectOf(text, {
    cut: [...days, by, length, bareDay],
    drop: [VERBS.extend, VERBS.shorten, VERBS.change, VERBS.move, ...(asked ? [VERBS.add, THE_END] : [])],
  });
  return {
    action: 'stretch',
    title: asked ? toIt(title) : ofIt(title, THE_END),
    date: days.length > 1 ? days[0].date : null,
    type,
    ...(until && { until: until.date }),
    ...(bareDay && { untilDay: bareDay.day }),
    ...(length && { length }),
    ...(by && !until && { by: shorter ? negative(by) : by }),
  };
}

/** "תקדים שעה אחורה": it's already earlier. */
const isBack = ({ minutes, days, months }) => (minutes ?? days + months) < 0;

/** What is said of a move, or null when it isn't one. */
function readMove({ text, dates, hour }) {
  const isMove = any(text, VERBS.move);
  const isOfHour = any(text, `(?:את )?${THE_HOUR}|${ANOTHER_HOUR}`);
  const toNextWeek = !dates.length && any(text, NEXT_WEEK);
  if (!isMove && !(any(text, VERBS.change) && (dates.length || hour || isOfHour || toNextWeek))) return null;
  // "ל-3 עד 7 בפברואר": its new last day. "של מחר ליום ראשון": the day it goes to is the last one
  const until = dates.find((said) => said.isEnd && !said.isTo);
  const days = dates.filter((said) => said !== until);
  const rest = [...dates, ...(hour?.cut ?? [])].reduce(blank, text);
  const by =
    isMove && !days.some((said) => !said.words.startsWith('של ')) && !hour && !toNextWeek ? findShift(rest) : null; // "תדחה את הקניות בשעה"
  const isStart = days.length > 0 && any(text, `(?:את )?${THE_START}`);
  // The day it's on now: the first of two, or "של מחר" by itself
  const now = days.length > 1 || days[0]?.words.startsWith('של ') ? days[0] : null;
  const to = days.length === 1 && now ? null : days.at(-1);
  return { now, to, until, by, toNextWeek, isStart, asksHour: isOfHour && !hour && !by };
}

export function move(said) {
  const { text, dates, type, hour, part } = said;
  const read = readMove(said);
  if (!read) return;
  const { now, to, until, by, toNextWeek, isStart, asksHour } = read;
  const title = subjectOf(text, {
    cut: [...dates, ...(hour?.cut ?? []), by],
    drop: [VERBS.move, VERBS.change, ANOTHER_HOUR, ANOTHER_DAY, NEXT_WEEK],
  });
  return {
    action: 'move',
    title: ofIt(isStart ? ofIt(title, THE_START) : title, THE_HOUR),
    date: now?.date ?? null,
    type,
    to: to?.date ?? null,
    ...(until && { until: until.date }),
    ...(toNextWeek && { toNextWeek }),
    ...(isStart && { isStart }),
    ...(hour && { hour }),
    ...(part && { part }),
    ...(by && { by: any(text, VERBS.earlier) && !isBack(by) ? negative(by) : by }),
    ...(asksHour && { hour: { isAsked: true } }),
  };
}
