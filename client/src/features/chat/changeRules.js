import { blank } from './dateWords.js';
import { DAYS, findLength, findShift } from './lengthWords.js';
import { subjectOf } from './subject.js';
import { VERBS, any } from './vocabulary.js';

/**
 * The rules of understand.js for changing an event that is there: when it is, and until when. The commands are
 * { action: 'move', title, date, type, to, until?, hour?, by? } and
 * { action: 'stretch', title, date, type, until?, length?, by? }. `date`: the day it's on now, when it was said. `by`: how much
 * later (or earlier, below zero) it moves, as { days, months } or { minutes }. `hour.time` null: with no hour any more.
 */

const ANOTHER_HOUR = 'לשעה (?:אחרת|מאוחרת(?: יותר)?|מוקדמת(?: יותר)?)';
const ANOTHER_DAY = 'ל(?:יום|תאריך|מועד) אחר';
const THE_HOUR = 'ה?שעה';
const THE_END = '(?:ה?תאריך |תאריך )?ה?(?:סיום|סוף)';

/** The name of the event in "השעה של הקניות", "תאריך הסיום של החופשה", "השעה מהקניות". */
const ofIt = (title, what) => title.replace(new RegExp(`^${what}(?: של)?(?: מ(?=ה)| |$)`), '');

const negative = ({ minutes, days, months }) => (minutes ? { minutes: -minutes } : { days: -days, months: -months });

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
  return { action: 'stretch', title, date: null, type, length: { days: 1, months: 0 } };
}

const MORE_DAYS = new RegExp(`^(?:\\S+ )?(?:${VERBS.add}) (?:עוד )?(?=${DAYS} ל)`);
/** "תוסיף עוד יום לחופשה", and not "תוסיף יום הולדת". */
export function addDaysTo({ text, type }) {
  if (type !== 'trip' || !MORE_DAYS.test(text)) return;
  const rest = `ב${text.replace(MORE_DAYS, '')}`; // As in "להאריך ביום"
  const by = findShift(rest);
  return by && { action: 'stretch', title: subjectOf(rest, { cut: [by] }).replace(/^ל/, 'ה'), date: null, type, by };
}

/** "תאריך את החופשה עד 9 בפברואר", "תקצר את החופשה ביום", "תשנה את הסיום של החופשה ל-9 בפברואר". */
export function stretch({ text, dates, type, hour, asked }) {
  const isEnd = any(text, `(?:את )?${THE_END}`) && any(text, `${VERBS.change}|${VERBS.move}`);
  const shorter = any(text, VERBS.shorten);
  if (asked || !(isEnd || shorter || any(text, VERBS.extend))) return;
  if (hour && !dates.length) return null; // An hour that something ends at isn't kept
  const by = findShift(text);
  const days = by ? dates.filter((said) => said.start >= by.end || said.end <= by.start) : dates; // "בעוד יומיים"
  const until = days.at(-1);
  const length = until || by ? null : findLength(text);
  const title = subjectOf(text, {
    cut: [...days, by, length],
    drop: [VERBS.extend, VERBS.shorten, VERBS.change, VERBS.move],
  });
  return {
    action: 'stretch',
    title: ofIt(title, THE_END),
    date: days.length > 1 ? days[0].date : null,
    type,
    ...(until && { until: until.date }),
    ...(length && { length }),
    ...(by && !until && { by: shorter ? negative(by) : by }),
  };
}

export function move({ text, dates, type, hour }) {
  const isMove = any(text, VERBS.move);
  const isOfHour = any(text, `(?:את )?${THE_HOUR}|${ANOTHER_HOUR}`);
  if (!isMove && !(any(text, VERBS.change) && (dates.length || hour || isOfHour))) return;
  // "ל-3 עד 7 בפברואר": its new last day. "של מחר ליום ראשון": the day it goes to is the last one
  const until = dates.find((said) => said.isEnd && !said.isTo);
  const days = dates.filter((said) => said !== until);
  const rest = [...dates, ...(hour?.cut ?? [])].reduce(blank, text);
  const by = isMove && !days.length && !hour ? findShift(rest) : null; // "תדחה את הקניות בשעה"
  const title = subjectOf(text, {
    cut: [...dates, ...(hour?.cut ?? []), by],
    drop: [VERBS.move, VERBS.change, ANOTHER_HOUR, ANOTHER_DAY],
  });
  return {
    action: 'move',
    title: ofIt(title, THE_HOUR),
    date: days.length > 1 ? days[0].date : null,
    type,
    to: days.at(-1)?.date ?? null,
    ...(until && { until: until.date }),
    ...(hour && { hour }),
    ...(by && { by: any(text, VERBS.earlier) ? negative(by) : by }),
    ...(isOfHour && !hour && !by && { hour: { isAsked: true } }),
  };
}
