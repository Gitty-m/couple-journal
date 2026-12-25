import { findDates, findRange, plainText, spellOut } from './dateWords.js';
import { findTime } from './timeWords.js';
import {
  COURTESY,
  EVERY_WEEKDAY,
  OPEN,
  PAST,
  QUESTION,
  REPEATS,
  SOMEDAY,
  TIES,
  VERBS,
  any,
  categoryOf,
  pageOf,
  typeOf,
  word,
} from './vocabulary.js';

/**
 * Turns a request in everyday Hebrew into a command, with rules only: it is immediate, works on the device and sends
 * nothing anywhere. What the rules don't know is null.
 *
 * Commands: { action: 'add', title, date, type, hebrew, repeat? ('weekly' | 'monthly' | 'yearly'), until?, hour? } ·
 * { action: 'idea', title, category } ·
 * { action: 'suggest', category } · { action: 'show', from, to } · { action: 'upcoming' } · { action: 'find', title } ·
 * { action: 'remember', title, date, text } · { action: 'delete', title, date, type, hour? } ·
 * { action: 'move', title, date, type, to, hour? } · { action: 'together' } · { action: 'open', page } · { action: 'help' }.
 * `hour`: { time, other?, until? }, as `findTime` found it. `date` and `to` are null when they weren't said. `unsure`: it changes something, but may not be what was meant, so ask.
 */

const without = (text, source) => text.replace(word(source), '$1').replace(/\s+/g, ' ').trim();
const EDGES = /^[\s,.:;!?-]+|[\s,.:;!?-]+$/g;

/** What is left of a request without its dates, its verb and its courtesies: the name of the thing itself. */
function subjectOf(text, { cut = [], drop = [] }) {
  let rest = text;
  for (const { start, end } of cut.filter(Boolean).sort((a, b) => b.start - a.start))
    rest = rest.slice(0, start) + rest.slice(end);
  rest = rest.replace(/\s+/g, ' ').trim();
  for (const source of [...drop, COURTESY, COURTESY]) rest = without(rest, source);
  for (let before = null; before !== rest;) {
    before = rest;
    rest = rest.replace(EDGES, '').replace(new RegExp(`^(?:${TIES})(?=\\s|$)\\s*`), '');
  }
  return rest;
}

const isQuestion = (text) => /\?/.test(text) || any(text.split(' ').slice(0, 3).join(' '), `ו?(?:${QUESTION})`);
const wordCount = (text) => text.split(' ').length;

/**
 * The rules, in the order they are asked. Each reads what was said (`readRequest`) and returns a command, undefined when
 * it isn't what the rule knows, or null when it's clear that nothing was asked for, and then no other rule is.
 */
const RULES = [
  help,
  together,
  remove,
  move,
  writtenIdea,
  askForIdea,
  askAboutCalendar,
  openPage,
  otherQuestion,
  remember,
  saveIdea,
  justTalking,
  add,
];

/** `today` is a Date at midnight. Returns a command, or null when the rules don't know. */
export function understand(input, today) {
  const said = readRequest(input, today);
  for (const rule of RULES) {
    const command = rule(said);
    if (command !== undefined) return command;
  }
  return null;
}

/** How it returns ("כל שבוע"), and the text without those words: what is left names it and its first day. */
function readRepeat(text) {
  const onWeekday = word(EVERY_WEEKDAY);
  if (onWeekday.test(text)) {
    const first = (_all, before, day) => `${before}${day === 'שבת' ? 'בשבת' : `ביום ${day}`}`;
    return { repeat: 'weekly', text: text.replace(onWeekday, first) };
  }
  const [repeat, source] = REPEATS.find(([, words]) => any(text, words)) ?? [];
  return repeat ? { repeat, text: without(text, source) } : { repeat: null, text };
}

function readRequest(input, today) {
  const { text, repeat } = readRepeat(spellOut(plainText(input)));
  const dates = findDates(text, { today });
  const isMove = any(text, `${VERBS.move}|${VERBS.change}`);
  return {
    input,
    today,
    text,
    dates,
    hour: findTime(text, dates, { isMove }),
    first: dates.find((said) => !said.isEnd),
    end: dates.find((said) => said.isEnd),
    type: typeOf(text),
    question: isQuestion(text),
    asked: any(text, VERBS.add),
    repeat,
  };
}

function help({ text }) {
  const greeting = /^(?:היי|הי|שלום|אהלן|בוקר טוב|ערב טוב)[ !.]*$/.test(text);
  if (greeting || any(text, 'עזרה|מה אתה יודע|מה את יודעת|מה אפשר לבקש|איך זה עובד')) return { action: 'help' };
}

function together({ text }) {
  if (/כמה (?:זמן|ימים|שנים) (?:אנחנו|כבר|אנו)(?: \S+)* ?(?:ביחד|יחד|זוג)/.test(text)) return { action: 'together' };
}

function remove({ text, dates, first, type, hour }) {
  if (!any(text, VERBS.remove)) return;
  const title = subjectOf(text, { cut: [...dates, hour], drop: [VERBS.remove] });
  return { action: 'delete', title, date: first?.date ?? null, type, ...(hour && { hour }) };
}

function move({ text, dates, first, type, hour }) {
  if (!any(text, VERBS.move) && !(any(text, VERBS.change) && (first || hour))) return;
  // "של מחר ליום ראשון": the date it goes to is the last one
  const to = dates.at(-1)?.date ?? null;
  const date = dates.length > 1 ? first.date : null;
  const title = subjectOf(text, { cut: [...dates, hour], drop: [VERBS.move, VERBS.change] });
  return { action: 'move', title, date, type, to, ...(hour && { hour }) };
}

/** "רעיון: צניחה חופשית". */
function writtenIdea({ text }) {
  const idea = /^(?:(?:\S+ )?(?:\S+ )?)?(?:רעיון|רעיונות)(?: ל(?:דייט|מתנה|ברכה))? ?(?::|-) ?(.+)$/.exec(text);
  if (idea) return { action: 'idea', title: idea[1], category: categoryOf(text) };
}

function askForIdea({ text, first }) {
  const wants =
    /^(?:רעיון|רעיונות)[ ?!.]*$/.test(text) ||
    any(
      text,
      '(?:תן|תני|תנו|תביא|תביאי|תציע|תציעי|הצע|יש|צריך|צריכה|צריכים|רוצה|רוצים|מחפש|מחפשת|מחפשים)(?: לי| לנו| לך)?(?: איזה)? (?:רעיון|רעיונות|השראה)',
    ) ||
    any(
      text,
      '(?:רעיון|רעיונות) ל\\S+|מה (?:נעשה|עושים|לעשות|בא לך לעשות|לקנות|לכתוב)|משעמם|משעמם לנו|לאן (?:נלך|נצא|הולכים)|תפתיע|תפתיעי|הגרל|תגריל|תגרילי',
    );
  if (!wants || any(text, VERBS.save)) return;
  return { action: 'suggest', category: categoryOf(text), date: first?.date ?? null };
}

function askAboutCalendar(said) {
  if (!said.question) return;
  if (any(said.text, 'מתי|כמה (?:זמן|ימים|שבועות) (?:עד|נשאר|נשארו|עוד|יש)|(?:עוד|בעוד) כמה (?:זמן|ימים)'))
    return askWhen(said);
  return askWhatIsPlanned(said);
}

function askWhen({ text, dates }) {
  const ties = 'מתי|כמה|ב?עוד|ימים|שבועות|זמן|נשאר|נשארו|עד|בפעם האחרונה|פעם אחרונה|לאחרונה|יש|חל|יוצא';
  const title = subjectOf(text, { cut: dates, drop: [...Array(5).fill(ties), PAST] });
  if (title) return { action: 'find', title };
}

function askWhatIsPlanned({ text, first, today }) {
  const plans = any(
    text,
    'יש|קורה|מתוכנן|מתוכננת|מתוכננים|קבוע|קבענו|תכננו|התוכניות|תוכניות|הולך|פנוי|פנויים|עושים|מחכה|האירוע הבא|הדבר הבא',
  );
  if (!plans) return;
  const range = findRange(text, today);
  if (range) return { action: 'show', from: range.from, to: range.to };
  if (first) return { action: 'show', from: first.date, to: first.date };
  if (any(text, 'יש לנו|יש לי|יש|מתוכנן|בקרוב|הקרוב|הבא|תוכניות|התוכניות|קבענו')) return { action: 'upcoming' };
}

function openPage({ text }) {
  const page = any(text, OPEN) && pageOf(text);
  if (page && wordCount(text) <= 6) return { action: 'open', page };
}

/** Any other question, unless it proposes something: "נלך למסעדה בשבת?" */
function otherQuestion({ question, asked, type, first }) {
  if (question && !asked && !(type && first)) return null;
}

/** Something that already happened: the words themselves are the beginning of the memory. */
function remember({ input, text, today, asked }) {
  if (asked || !any(text, PAST)) return;
  const days = findDates(text, { today, past: true });
  const day = days.find((said) => !said.isEnd) ?? days[0];
  const cut = days.filter((said) => said === day || said.isEnd);
  const title = subjectOf(text, { cut, drop: ['ו?היה \\S+(?: \\S+)?$', PAST] });
  return { action: 'remember', title, date: day?.date ?? null, text: input.trim() };
}

/** "תשמור ...", or something for "someday". */
function saveIdea({ text, dates, first }) {
  if (first || !any(text, `${VERBS.save}|${SOMEDAY}`)) return;
  const title = subjectOf(text, { cut: dates, drop: [VERBS.save, VERBS.add, '(?:ה|כ)?רעיון', SOMEDAY, SOMEDAY] });
  if (title) return { action: 'idea', title, category: categoryOf(text) };
}

/** "בסוף לא נלך לסרט מחר", "חם היום". */
function justTalking({ text, today, asked, type, first, hour }) {
  if (asked) return;
  if (any(text, 'לא') || (!type && !hour && first?.date.getTime() === today.getTime())) return null;
}

function add({ text, question, asked, type, first, end, repeat, hour }) {
  if (!asked && !first && !end && !((type || hour) && wordCount(text) <= 5)) return;
  const cut = [first, end, hour];
  const title = subjectOf(text, { cut, drop: [VERBS.add, VERBS.save, '(?:ה|כ)?רעיון של'] });
  if (!title && !first) return;
  // An end that wasn't understood ("עד הקיץ"), or that comes before the beginning: ask, rather than set something else
  const isOdd = any(title, 'ו?עד') || Boolean(first && end && end.date <= first.date);
  return {
    action: 'add',
    title,
    date: first?.date ?? null,
    type: type ?? 'other',
    hebrew: Boolean(first?.hebrew),
    // A day and an hour are an appointment, also of a kind that isn't known
    unsure: isOdd || (!asked && (question || !(type || (first && hour)))),
    ...(repeat && { repeat }),
    ...(end && !isOdd && { until: end.date }),
    ...(hour && { hour }),
  };
}
