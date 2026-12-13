import { eventsApi } from '../../api/events.api.js';
import { ideasApi } from '../../api/ideas.api.js';
import { trashApi } from '../../api/trash.api.js';
import { EVENT_TYPES } from '../../constants/eventTypes.js';
import {
  addDays,
  daysUntil,
  formatDate,
  formatWeekdayDate,
  isSameDay,
  occurrencesBetween,
  parseIsoDate,
  pastEvents,
  startOfToday,
  timeSince,
  toIsoDate,
  upcomingEvents,
} from '../../utils/dates.js';
import { holidayOn } from '../../utils/holidays.js';
import { countLabel } from '../../utils/text.js';
import { findDates, plainText } from './dateWords.js';
import { bestMatches } from './matching.js';
import { typeOf } from './understand.js';

/**
 * What the chat does with a command (see understand.js), and what it says. An answer is
 * { text, events, memories, ideas, buttons, next }: `events` have `next` and `daysLeft`, `ideas` and `buttons` are
 * { label, run }, where `run` may return the next answer, and `next(input, command)` reads what is written right after a
 * question (`command`: what it would mean by itself), or returns null when it isn't an answer to it.
 *
 * `journal`: { spaceId, isPrivate, coupleSpace, isSharedItem, relationshipStart, events, memories, showHebrew,
 * openDialog, refreshData, showDay, goTo }.
 */

const MAX_TITLE = 100;
const SHOWN = 4;
const IDEAS_AT_ONCE = 3;
const PAGES = {
  import: '/memories/import',
  places: '/places',
  memories: '/memories',
  ideas: '/ideas',
  events: '/events',
  settings: '/settings',
};
const SUGGESTIONS = {
  dates: 'הנה כמה רעיונות. אפשר לבחור אחד, ונקבע מתי.',
  gifts: 'הנה כמה רעיונות למתנה. בחירה שומרת אותו ברעיונות שלכם.',
  wishes: 'הנה כמה ברכות. בחירה מעתיקה את הברכה.',
};

/** Examples for whoever doesn't know what can be asked. */
export const EXAMPLES = ['מה יש לנו השבוע?', 'רעיון לדייט', 'דייט ביום חמישי'];

const HELP = {
  text: 'אני יכול לקבוע, להזיז ולבטל אירועים, להציע רעיונות ולשמור אותם, ולמצוא דברים ביומן. למשל:',
  examples: [
    'תקבע סרט מחר',
    'תעביר את הסרט ליום ראשון',
    'מה יש לנו החודש?',
    'רעיון למתנה',
    'תשמור רעיון: צניחה חופשית',
  ],
};

function dayName(date) {
  const left = daysUntil(date);
  if (left === 0) return 'היום';
  if (left === 1) return 'מחר';
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return sameYear
    ? formatWeekdayDate(date)
    : formatDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

const onDay = (event, date) => ({ ...event, next: date, daysLeft: daysUntil(date) });

function shuffled(list) {
  const pool = [...list];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

export function createAnswers(journal) {
  const handlers = {
    add,
    idea,
    suggest,
    show,
    upcoming,
    find,
    remember,
    delete: remove,
    move,
    together,
    open,
    help: () => HELP,
  };

  const answer = (command) => handlers[command.action](command);

  /** Asks first, when it isn't clear that this is what was meant. */
  const onceSure = (command, question, act) =>
    command.unsure ? { text: question, buttons: [{ label: 'כן', run: act }] } : act();

  function askWhen(text, then) {
    const today = startOfToday();
    const choices = [
      ['מחר', addDays(today, 1)],
      ['ביום שישי', addDays(today, (5 - today.getDay() + 7) % 7 || 7)],
      ['בעוד שבוע', addDays(today, 7)],
    ];
    return {
      text,
      buttons: choices.map(([label, date]) => ({ label, run: () => then({ date }) })),
      next(input, command) {
        const isNewRequest = command && (command.action !== 'add' || (command.title && !command.unsure));
        if (isNewRequest) return null;
        const text = plainText(input);
        const [said] = [text, `ב${text}`].flatMap((words) => findDates(words, { today })); // Also "שבת" by itself
        return said ? then(said) : null;
      },
    };
  }

  function add(command) {
    const { date, type } = command;
    const title = (command.title || (type !== 'other' && EVENT_TYPES[type].label) || '').slice(0, MAX_TITLE);
    const nameIt = (input, other) =>
      other && other.action !== 'add' ? null : add({ ...command, title: input.trim(), type: typeOf(input) ?? type });
    if (!title) return { text: `מה קובעים ל${dayName(date)}?`, next: nameIt };
    if (!date)
      return askWhen(`מתי לקבוע את "${title}"?`, (said) =>
        add({ ...command, title, date: said.date, hebrew: said.hebrew, unsure: false }),
      );
    return onceSure(command, `לקבוע "${title}" ל${dayName(date)}?`, () => createEvent({ ...command, title }));
  }

  async function createEvent({ title, date, type, hebrew }) {
    const { yearly } = EVENT_TYPES[type];
    const calendar = yearly && hebrew ? 'hebrew' : 'gregorian';
    const event = await eventsApi.create(journal.spaceId, { type, title, date: toIsoDate(date), yearly, calendar });
    changed(date);
    const share = async () => {
      await eventsApi.move(event.spaceId, event.id, journal.coupleSpace.id);
      journal.refreshData();
      return { text: 'שותף, ועכשיו הוא מופיע גם ביומן הזוגי.' };
    };
    return {
      text: `נקבע ל${dayName(date)}.`,
      events: [onDay(event, date)],
      buttons: [
        { label: 'ביטול', run: () => deleteEvent(event, 'בוטל.') },
        ...(journal.isPrivate ? [{ label: 'לשתף ביומן הזוגי', run: share }] : []),
      ],
    };
  }

  function changed(date) {
    journal.refreshData();
    if (date) journal.showDay(date);
  }

  async function idea(command) {
    const { title, category } = command;
    return onceSure(command, `לשמור ברעיונות: "${title}"?`, async () => {
      const saved = await ideasApi.create(journal.spaceId, { category, text: title });
      const undo = async () => {
        await ideasApi.remove(saved.spaceId, saved.id);
        return { text: 'בוטל.' };
      };
      const schedule = () => add({ title, type: 'date', date: null });
      return {
        text: `נשמר ברעיונות: "${title}".`,
        buttons: [
          ...(category === 'dates' ? [{ label: 'לקבוע תאריך', run: schedule }] : []),
          { label: 'ביטול', run: undo },
        ],
      };
    });
  }

  async function suggest({ category, date, shown = [] }) {
    const [builtIn, own] = await Promise.all([ideasApi.getSuggestions(), ideasApi.list(journal.spaceId, category)]);
    const all = [...own.map(({ text }) => text), ...builtIn[category]];
    const fresh = all.filter((text) => !shown.includes(text));
    const picked = shuffled(fresh.length ? fresh : all).slice(0, IDEAS_AT_ONCE);
    const choose = {
      dates: (text) => add({ title: text, type: 'date', date }),
      gifts: (text) => idea({ title: text, category }),
      wishes: async (text) => {
        await navigator.clipboard.writeText(text);
        return { text: 'הברכה הועתקה.' };
      },
    }[category];
    const planned = date ? occurrencesBetween(journal.events, date, date) : [];
    return {
      text: planned.length
        ? `${dayName(date)} כבר קבוע: ${planned.map(({ event }) => event.title).join(', ')}. ${SUGGESTIONS[category]}`
        : SUGGESTIONS[category],
      ideas: picked.map((text) => ({ label: text, run: () => choose(text) })),
      buttons: [{ label: 'עוד רעיונות', run: () => suggest({ category, date, shown: [...shown, ...picked] }) }],
    };
  }

  function show({ from, to }) {
    const oneDay = isSameDay(from, to);
    const label = oneDay
      ? dayName(from)
      : `${formatDate(from, { day: 'numeric', month: 'long' })} – ${formatDate(to, { day: 'numeric', month: 'long' })}`;
    const found = occurrencesBetween(journal.events, from, to).map(({ event, date }) => onDay(event, date));
    const holiday = oneDay && journal.showHebrew ? holidayOn(from) : null;
    journal.showDay(found[0]?.next ?? from);
    const day = holiday ? `${label}, ${holiday}` : label;
    if (!found.length)
      return {
        text: `${day}: עוד לא קבוע כלום.`,
        buttons: [
          {
            label: 'לקבוע משהו',
            run: () => (oneDay ? add({ title: '', type: 'other', date: from }) : suggest({ category: 'dates' })),
          },
          ...(oneDay ? [{ label: 'רעיון לדייט', run: () => suggest({ category: 'dates', date: from }) }] : []),
        ],
      };
    return listed(found, `${day}: ${countLabel(found.length, 'אירוע אחד', 'אירועים')}.`);
  }

  const listed = (events, text) => ({
    text: events.length > SHOWN ? `${text} הנה הראשונים, והשאר בלוח השנה.` : text,
    events: events.slice(0, SHOWN),
  });

  function upcoming() {
    const events = upcomingEvents(journal.events);
    if (!events.length)
      return {
        text: 'עוד לא קבוע כלום.',
        buttons: [{ label: 'רעיון לדייט', run: () => suggest({ category: 'dates' }) }],
      };
    return { text: 'זה מה שמחכה לכם:', events: events.slice(0, SHOWN) };
  }

  function find(command) {
    const events = matching(command);
    const memories = bestMatches(journal.memories, command, (memory) => parseIsoDate(memory.date));
    if (!events.length && !memories.length) return { text: `לא מצאתי ביומן "${command.title}".` };
    const [first] = events;
    const text = first && first.daysLeft >= 0 ? `${first.title}: ${dayName(first.next)}.` : 'זה מה שמצאתי:';
    return { text, events: events.slice(0, SHOWN), memories: memories.slice(0, SHOWN) };
  }

  /** The events a command is about: of those still ahead, or else of those that passed. */
  function matching(command) {
    const ahead = bestMatches(upcomingEvents(journal.events), command, (event) => event.next);
    if (ahead.length) return ahead;
    const past = pastEvents(journal.events).map((event) => onDay(event, parseIsoDate(event.date)));
    return bestMatches(past, command, (event) => event.next);
  }

  /** The one event that was meant, when it's clear, and otherwise a question. */
  function withEvent(command, then) {
    const events = matching(command);
    if (!events.length) return { ...upcoming(), text: 'לא מצאתי אירוע כזה. זה מה שקבוע:' };
    if (events.length === 1) return then(events[0]);
    return {
      text: 'לאיזה מהם הכוונה?',
      buttons: events
        .slice(0, SHOWN)
        .map((event) => ({ label: `${event.title} · ${dayName(event.next)}`, run: () => then(event) })),
    };
  }

  function remove(command) {
    return withEvent(command, (event) => ({
      text: `לבטל את האירוע?${journal.isPrivate && journal.isSharedItem(event) ? ' הוא יימחק גם מהיומן הזוגי.' : ''}`,
      events: [event],
      buttons: [{ label: 'כן, לבטל', run: () => deleteEvent(event, 'בוטל, ועבר לסל המחזור.') }],
    }));
  }

  async function deleteEvent(event, text) {
    await eventsApi.remove(event.spaceId, event.id);
    journal.refreshData();
    const restore = async () => {
      await trashApi.restore('events', event);
      journal.refreshData();
      return { text: 'האירוע חזר ליומן.' };
    };
    return { text, buttons: [{ label: 'להחזיר', run: restore }] };
  }

  function move(command) {
    return withEvent(command, (event) => {
      if (!command.to) return askWhen(`לאיזה יום להעביר את "${event.title}"?`, (said) => moveEvent(event, said.date));
      return onceSure(command, `להעביר את "${event.title}" ל${dayName(command.to)}?`, () =>
        moveEvent(event, command.to),
      );
    });
  }

  async function moveEvent(event, date) {
    const update = (iso) => eventsApi.update(event.spaceId, event.id, { date: iso });
    const moved = await update(toIsoDate(date));
    changed(date);
    const undo = async () => {
      await update(event.date);
      changed(event.next);
      return { text: 'האירוע חזר לתאריך הקודם.' };
    };
    return { text: `עבר ל${dayName(date)}.`, events: [onDay(moved, date)], buttons: [{ label: 'ביטול', run: undo }] };
  }

  function remember({ title, date, text }) {
    journal.openDialog('memory', { title, date: toIsoDate(date ?? startOfToday()), text });
    return { text: 'פתחתי חוויה חדשה עם מה שכתבתם. אפשר להוסיף תמונות ולשמור.' };
  }

  function together() {
    if (!journal.relationshipStart) return { text: 'עוד לא כתבתם ממתי אתם ביחד. אפשר להוסיף את זה ב"אנחנו".' };
    const { years, months, totalDays } = timeSince(journal.relationshipStart);
    const parts = [years && countLabel(years, 'שנה', 'שנים'), months && countLabel(months, 'חודש', 'חודשים')].filter(
      Boolean,
    );
    const days = `${totalDays.toLocaleString('he-IL')} ימים`;
    return { text: `אתם ביחד כבר ${parts.length ? `${parts.join(' ו-')}, שהם ${days}` : days}.` };
  }

  function open({ page }) {
    journal.goTo(PAGES[page]);
    return null;
  }

  return answer;
}
