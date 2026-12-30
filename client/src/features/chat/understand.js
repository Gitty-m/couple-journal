import { EVENT_TYPES } from '../../constants/eventTypes.js';
import { addDaysTo, addHour, ends, move, removeEnd, removeHour, stretch } from './changeRules.js';
import {
  blank,
  findDates,
  findRange,
  holidayNames,
  lastOfHoliday,
  nextHoliday,
  plainText,
  spellOut,
} from './dateWords.js';
import { findFromNow, findLength, hasLength, lastOf } from './lengthWords.js';
import { findPastRange } from './pastWords.js';
import { subjectOf, without } from './subject.js';
import { findDayPart, findTime } from './timeWords.js';
import {
  EVERY_WEEKDAY,
  MEMORIES,
  MEMORY,
  OPEN,
  PAST,
  QUESTION,
  REPEATS,
  SOMEDAY,
  THANKS,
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
 * { action: 'recall', title, from, to }, of what was · { action: 'holiday', name, year? } ·
 * { action: 'remember', title, date, text } · { action: 'delete', title, date, type, hour? } ·
 * 'move' and 'stretch' (changeRules.js) · { action: 'together' } · { action: 'open', page } · { action: 'help' } ·
 * { action: 'thanks' }.
 * `hour`: as `findTime` found it. `part`: "בערב", with no hour (`findDayPart`). `date` is null when they weren't said. `unsure`: it changes something, but may not be what was meant, so ask.
 */

const isQuestion = (text) => /\?/.test(text) || any(text.split(' ').slice(0, 3).join(' '), `ו?(?:${QUESTION})`);
const wordCount = (text) => text.split(' ').filter(Boolean).length;

/**
 * The rules, in the order they are asked. Each reads what was said (`readRequest`) and returns a command, undefined when
 * it isn't what the rule knows, or null when it's clear that nothing was asked for, and then no other rule is.
 */
const RULES = [
  help,
  thanks,
  together,
  removeHour,
  removeEnd,
  remove,
  addHour,
  addDaysTo,
  stretch,
  ends,
  move,
  writtenIdea,
  writtenMemory,
  whichIdeas,
  askForIdea,
  lookFor,
  askAboutPast,
  askAboutCalendar,
  openPage,
  otherQuestion,
  remember,
  saveIdea,
  justTalking,
  add,
];

/** What changes the journal's own events. "תזכיר לי לבטל את המנוי" is only something to set. */
const CHANGES = new Set([removeHour, removeEnd, remove, stretch, ends, move]);

/** `today` is a Date at midnight. Returns a command, or null when the rules don't know. */
export function understand(input, today) {
  const said = readRequest(input, today);
  for (const rule of RULES) {
    if (said.isReminder && CHANGES.has(rule)) continue;
    const command = rule(said);
    if (command !== undefined) return command;
  }
  return null;
}

/** "בין 4 ל-5": from one hour until another, when it's the last thing said. */
const BETWEEN = /(^|\s)בין (?:ה-?)?(\d{1,2}(?::\d\d)?) ל-?(\d{1,2}(?::\d\d)?)(?=[.!?]*$)/;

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
  const plain = plainText(input);
  const isReminder = any(plain.split(' ').slice(0, 2).join(' '), VERBS.remind);
  const isMove = !isReminder && any(plain, `${VERBS.move}|${VERBS.change}`);
  const { text, repeat } = readRepeat(spellOut(plain.replace(BETWEEN, '$1מ-$2 עד $3'), { isMove }));
  const fromNow = isMove ? null : findFromNow(text);
  const dates = [...findDates(text, { today }), ...(fromNow ? [{ ...fromNow, date: today }] : [])];
  const hour = fromNow ? { fromNow: fromNow.minutes, cut: [] } : findTime(text, dates, { isMove });
  // "מחר בערב" is a time and not a part of the name, though which hour it is wasn't said
  const part = hour ? null : findDayPart(text, dates, { isMove });
  return {
    input,
    today,
    isReminder,
    text: part ? blank(text, part) : text,
    dates,
    hour,
    part,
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

function thanks({ text }) {
  if (new RegExp(`^(?:${THANKS})[ !.]*$`).test(text)) return { action: 'thanks' };
}

function together({ text }) {
  if (
    /^מתי (?:נפגשנו|התחלנו|הכרנו|נהיינו)(?: (?:לראשונה|בפעם הראשונה|לצאת|להיות ביחד|זוג|אחד את השנייה?))?[ ?]*$/.test(
      text,
    )
  )
    return { action: 'together' };
  if (/כמה (?:זמן|ימים|שנים) (?:אנחנו|כבר|אנו)(?: \S+)* ?(?:ביחד|יחד|זוג)/.test(text)) return { action: 'together' };
}

function remove({ text, dates, first, type, hour }) {
  if (!any(text, VERBS.remove)) return;
  const title = subjectOf(text, { cut: [...dates, ...(hour?.cut ?? [])], drop: [VERBS.remove] });
  return { action: 'delete', title, date: first?.date ?? null, type, ...(hour && { hour }) };
}

/** "רעיון: צניחה חופשית". */
function writtenIdea({ text }) {
  const idea = /^(?:(?:\S+ )?(?:\S+ )?)?(?:רעיון|רעיונות)(?: ל(?:דייט|מתנה|ברכה))? ?(?::|-) ?(.+)$/.exec(text);
  if (idea) return { action: 'idea', title: idea[1], category: categoryOf(text) };
}

/** "תוסיפי חוויה: היינו בים היום", "חוויה חדשה - פיקניק בפארק". */
function writtenMemory({ text, today }) {
  const asked = `(?:(?:\\S+ )?(?:${VERBS.add}|${VERBS.save}|${VERBS.write})(?: לנו| לי)? )`;
  const said = new RegExp(`^(?:${asked}${MEMORY}(?: ?[:,-] ?| |$)|${MEMORY} ?[:-] ?)(?<rest>.*)$`).exec(text);
  if (!said) return;
  const { rest } = said.groups;
  const day = findDates(rest, { today, past: true }).find((one) => !one.isEnd);
  return {
    action: 'remember',
    title: subjectOf(rest, { cut: [day] }),
    date: day?.date ?? null,
    text: rest.trim(),
  };
}

/** "אילו רעיונות יש לנו?": those that are kept, and not a new one. */
function whichIdeas({ text }) {
  const asks = '(?:אילו|איזה|אלו|מה|מהם|כמה) ה?רעיונות';
  if (new RegExp(`^${asks}(?: (?:יש|שמרנו|כתבנו|אספנו|לנו|לי|שלנו|שלי|כבר|ביומן|שמורים))*[ ?]*$`).test(text))
    return { action: 'open', page: 'ideas' };
}

function askForIdea({ text, first }) {
  const wants =
    /^(?:רעיון|רעיונות)[ ?!.]*$/.test(text) ||
    any(
      text,
      '(?:תן|תני|תנו|תביא|תביאי|תציע|תציעי|הצע|יש|צריך|צריכה|צריכים|רוצה|רוצים|תמצא|תמצאי|חפש|חפשי|תחפש|תחפשי|מחפש|מחפשת|מחפשים)(?: לי| לנו| לך)?(?: איזה)? (?:רעיון|רעיונות|השראה)',
    ) ||
    any(
      text,
      '(?:רעיון|רעיונות) ל\\S+|מה (?:נעשה|עושים|לעשות|בא לך לעשות|לקנות|לכתוב)|משעמם|משעמם לנו|לאן (?:נלך|נצא|הולכים)|תפתיע|תפתיעי|הגרל|תגריל|תגרילי',
    );
  if (!wants || any(text, VERBS.save)) return;
  return { action: 'suggest', category: categoryOf(text), date: first?.date ?? null };
}

/** "חפש סדנה", "תמצאי לי את הטיול לאילת": in the journal. */
function lookFor({ text, dates, first }) {
  if (!any(text.split(' ').slice(0, 3).join(' '), VERBS.find)) return;
  const title = subjectOf(text, { cut: dates, drop: [VERBS.find, `(?:ה?(?:${MEMORIES}))(?: של)?`] });
  if (!title && !first) return null;
  return { action: 'find', title, ...(first && { date: first.date }) };
}

const IS_HOLIDAY = new RegExp(`^ה?(?<name>${holidayNames.join('|')})(?: (?:ב-?|של )?(?<year>\\d{4}))?$`);

/** What is said after a time that passed, and is a part of it. */
const LAST_TIME = 'שעבר|שעברה|האחרון|האחרונה';

/** "מה עשינו בקיץ?", "איפה אכלנו סושי?", "חוויות מ-2024": of what is written already. */
function askAboutPast({ question, text, today }) {
  if (new RegExp(`^כמה (?:${MEMORIES})(?: (?:יש|שמרנו|כתבנו|לנו|לי|כבר|ביומן))*[ ?]*$`).test(text))
    return { action: 'recall', title: '', from: null, to: null };
  if (any(text, 'מתי')) return; // When it was: a thing to find
  const range = findPastRange(text, today);
  const isOfMemories = range && any(text, OPEN) && pageOf(text) === 'memories';
  if (!isOfMemories && !(question && any(text, PAST))) return;
  const day = findDates(text, { today, past: true }).find((one) => one.date <= today);
  // "ב-3 במאי" is a day, though "במאי" alone is the whole month
  const when = day && !(range && range.start <= day.start) ? { ...day, from: day.date, to: day.date } : range;
  // "בחנוכה" is all of its days
  const isHoliday = when === null ? false : any(when.words ?? '', `[בל]?(?:${holidayNames.join('|')})`);
  const drop = [
    'כמה פעמים',
    QUESTION,
    PAST,
    PAST,
    ...(when ? [LAST_TIME] : []),
    ...(isOfMemories ? [OPEN, MEMORIES] : []),
  ];
  const title = subjectOf(text, { cut: [when], drop });
  if (!title && !when) return;
  return {
    action: 'recall',
    title,
    from: when?.from ?? null,
    to: isHoliday ? lastOfHoliday(when.to) : (when?.to ?? null),
  };
}

function askAboutCalendar(said) {
  if (!said.question) return;
  if (
    any(
      said.text,
      'מתי|ב?איזה (?:תאריך|יום)|מה ה?תאריך|ב?איז[וה] שעה|מה השעה של|כמה (?:זמן|ימים)(?= ה)|כמה (?:זמן|ימים|שבועות) (?:עד|נשאר|נשארו|עוד|יש)|(?:עוד|בעוד) כמה (?:זמן|ימים)',
    )
  )
    return askWhen(said);
  return askWhatIsPlanned(said);
}

function askWhen({ text, dates }) {
  const ties =
    'מתי|ב?איזה (?:תאריך|יום)|מה ה?תאריך|ב?איז[וה] שעה|מה השעה|נגמר(?:ת|ים|ות)?|חוזר(?:ים|ות)|מסתיי(?:ם|מת|מים|מות)|מתחיל(?:ה|ים|ות)?|כמה|ב?עוד|ימים|שבועות|זמן|נשאר|נשארו|עד|בפעם האחרונה|פעם אחרונה|לאחרונה|יש|חל|יוצא';
  const drop = [...Array(5).fill(ties), PAST];
  const holiday = IS_HOLIDAY.exec(subjectOf(text, { drop }));
  if (holiday) {
    const { name, year } = holiday.groups;
    return { action: 'holiday', name, ...(year && { year: Number(year) }) };
  }
  const title = subjectOf(text, { cut: dates, drop });
  if (title) return { action: 'find', title };
}

function askWhatIsPlanned({ text, first, end, today }) {
  const range = findRange(text, today);
  // "מה בסופ"ש?": nothing else is said
  const isOnlyWhen = (range || first) && !subjectOf(text, { cut: [range ?? first], drop: [QUESTION] });
  const plans =
    isOnlyWhen ||
    any(
      text,
      '(?:ה|ב)?לו"?ז|יש|קורה|מתוכנן|מתוכננת|מתוכננים|קבוע|קבענו|תכננו|התוכניות|תוכניות|הולך|פנוי|פנויים|עושים|מחכה|האירוע הבא|הדבר הבא',
    );
  if (!plans) return;
  // "ב-3 בפברואר" is a day, though "בפברואר" alone is the whole month. "סוף השבוע" is both of its days, and not the first
  const isInDay = first && range && first.start !== range.start && first.start < range.end && range.start < first.end;
  const holiday = new RegExp(`(?:^|\\s)[בל](?<name>${holidayNames.join('|')})(?=[\\s?.!]|$)`).exec(text);
  if (holiday) return { action: 'show', ...nextHoliday(holiday.groups.name, today) };
  if (range && !isInDay) return { action: 'show', from: range.from, to: range.to };
  if (first) return { action: 'show', from: first.date, to: end?.date > first.date ? end.date : first.date };
  if (any(text, 'יש לנו|יש לי|יש|מתוכנן|בקרוב|הקרוב|הבא|תוכניות|התוכניות|קבענו')) return { action: 'upcoming' };
}

function openPage({ text, first, end, today }) {
  const page = any(text, OPEN) && pageOf(text);
  if (!page) return;
  // "תראה לי את האירועים של ינואר", "איפה התמונות מפריז?": only those
  const range = page === 'events' ? findRange(text, today) : null;
  if (range) return { action: 'show', from: range.from, to: range.to };
  if (page === 'events' && first) return { action: 'show', from: first.date, to: end?.date ?? first.date };
  const title =
    page === 'memories' ? subjectOf(text, { drop: [OPEN, `ה?(?:${MEMORIES})`, 'שלנו|שלי|כל|האחרונות'] }) : '';
  if (title && title !== 'אלבום') return { action: 'recall', title, from: null, to: null };
  if (page && wordCount(text) <= 6) return { action: 'open', page };
}

/** Any other question, unless it proposes something: "נלך למסעדה בשבת?" */
function otherQuestion({ question, asked, type, first, hour, part }) {
  if (question && !asked && !(first && (type || hour || part))) return null;
}

/** Something that already happened: the words themselves are the beginning of the memory. */
function remember({ input, text, today, asked }) {
  const isTold = any(text, `ש(?:${PAST})`); // "תרשום שאכלנו פיצה"
  if (!isTold && (asked || !any(text, PAST))) return;
  const days = findDates(text, { today, past: true });
  const day = days.find((said) => !said.isEnd) ?? days[0];
  const cut = days.filter((said) => said === day || said.isEnd);
  const title = subjectOf(text, {
    cut,
    drop: isTold ? [VERBS.add, VERBS.save, VERBS.write, `ש(?:${PAST})`] : ['ו?היה \\S+(?: \\S+)?$', PAST],
  });
  return { action: 'remember', title, date: day?.date ?? null, text: input.trim() };
}

/** "תשמור ...", or something for "someday". */
function saveIdea({ text, dates, first }) {
  if (first || !any(text, `${VERBS.save}|${SOMEDAY}`)) return;
  const title = subjectOf(text, { cut: dates, drop: [VERBS.save, VERBS.add, '(?:ה|כ)?רעיון', SOMEDAY, SOMEDAY] });
  if (title) return { action: 'idea', title, category: categoryOf(text) };
}

/** "בסוף לא נלך לסרט מחר", "חם היום". */
function justTalking({ text, today, asked, type, first, hour, part }) {
  if (asked) return;
  if (any(text, 'לא') || (!type && !hour && !part && first?.date.getTime() === today.getTime())) return null;
}

/** Until when: the last day that was said, or "לשבוע" and "ל-5 ימים" from the first day on. */
function untilOf({ text, dates, first, end, repeat, type }) {
  const length = !end && !repeat ? findLength(dates.reduce(blank, text), { isHoliday: type === 'trip' }) : null;
  const until = length && first ? lastOf(first.date, length) : end?.date;
  return {
    length,
    until: until > (first?.date ?? 0) ? until : null,
    isBefore: Boolean(first && end && end.date <= first.date),
  };
}

/** What may be set at once: what was asked for, a thing of a known kind, or a day with an hour, which is an appointment. */
const isClear = ({ asked, question, type, first, hour, part, today }) =>
  asked || (!question && Boolean(type || (first && (hour || (part && first.date > today)))));

/** An end that wasn't understood ("עד הקיץ"), or a length ("כמה ימים"): ask, rather than set something else. */
const isLeftOver = (title, { type, until, length }) =>
  any(title, 'ו?עד') || (type === 'trip' && !until && !length && hasLength(title));

/** "שבוע באילת": without its length only the place is left. */
const nameOf = (title, { type, length }) =>
  length && type === 'trip' && /^ב\S/.test(title) ? `${EVENT_TYPES.trip.label} ${title}` : title;

/** Whether `said` asks to add something: a day or an end, or a short sentence of a known kind or with an hour. */
const asksToAdd = ({ text, asked, type, first, end, hour }) =>
  Boolean(asked || first || end || ((type || hour) && wordCount(text) <= 5));

/** The event to add, once its title is known. `span`: until when, from untilOf. Anything odd makes it a question. */
function eventOf(said, title, { length, until, isBefore }) {
  const { type, first, repeat, hour, part } = said;
  const isOdd = isBefore || isLeftOver(title, { type, until, length });
  return {
    action: 'add',
    title: nameOf(title, { type, length }),
    date: first?.date ?? null,
    type: type ?? 'other',
    hebrew: Boolean(first?.hebrew),
    unsure: isOdd || !isClear(said),
    ...(repeat && { repeat }),
    ...(until && !isOdd && { until }),
    ...(length && !first && { length }),
    ...(hour && { hour }),
    ...(part && { part }),
  };
}

function add(said) {
  const { text, first, end, hour } = said;
  if (/^(?:\S+ )?הערה ל/.test(text)) return null; // Not something that can be done here
  if (!asksToAdd(said)) return;
  const span = untilOf(said);
  const cut = [first, end, span.length, ...(hour?.cut ?? [])];
  const title = subjectOf(text, { cut, drop: [VERBS.add, VERBS.save, '(?:ה|כ)?רעיון של'] });
  if (!title && !first) return;
  return eventOf(said, title, span);
}
