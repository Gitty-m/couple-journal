import { eventsApi } from '../../api/events.api.js';
import { trashApi } from '../../api/trash.api.js';
import { EVENT_TYPES } from '../../constants/eventTypes.js';
import { addDays, nextOccurrence, parseIsoDate, startOfToday, toIsoDate } from '../../utils/dates.js';
import { newUuid } from '../../utils/uuid.js';
import { SHOWN, dayName, onDay, onceSure, whenIs } from './answerParts.js';
import { findDates, plainText } from './dateWords.js';
import { matchingEvents } from './matching.js';
import { findTime } from './timeWords.js';
import { typeOf } from './vocabulary.js';

const MAX_TITLE = 100;
const EVERY = { weekly: 'כל שבוע', monthly: 'כל חודש', yearly: 'כל שנה' };

const atHour = (time) => (time ? ` ב־${time}` : '');

/** A day, an hour or both, as an answer to "מתי?": { date, hebrew, hour }, or null. With no day, the next time it's that hour. */
function readWhen(input) {
  const text = plainText(input);
  const today = startOfToday();
  const found = [text, `ב${text}`].map((words) => [words, findDates(words, { today })]); // Also "שבת" by itself
  const [words, dates] = found.find(([, days]) => days.length) ?? found[0];
  const hour = findTime(words, dates, { isMove: true });
  if (dates.length) return { ...dates[0], hour };
  const now = new Date().toTimeString().slice(0, 5);
  return hour && { date: hour.time > now ? today : addDays(today, 1), hour };
}

/** Asks for the day. The usual ones are buttons, and anything written is read as a date. */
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
      const said = isNewRequest ? null : readWhen(input);
      return said ? then(said) : null;
    },
  };
}

/** Setting, moving and deleting events. */
export function eventAnswers(journal, answer) {
  return { add, move, delete: remove };

  function add(command) {
    const { date, type } = command;
    const title = (command.title || (type !== 'other' && EVENT_TYPES[type].label) || '').slice(0, MAX_TITLE);
    const nameIt = (input, other) => {
      if (other && other.action !== 'add') return null;
      const withHour = other?.hour && other.title ? { title: other.title, hour: other.hour } : { title: input.trim() };
      return add({ ...command, ...withHour, type: typeOf(input) ?? type });
    };
    if (!title) return { text: `מה קובעים ל${dayName(date)}?`, next: nameIt };
    if (!date)
      return askWhen(`מתי לקבוע את "${title}"?`, (said) =>
        add({
          ...command,
          ...{ title, date: said.date, hebrew: said.hebrew, hour: said.hour ?? command.hour, unsure: false },
        }),
      );
    const every = command.repeat ? `, ${EVERY[command.repeat]}` : '';
    const until = command.until ? ` עד ${dayName(command.until)}` : '';
    return onceSure(command, `לקבוע "${title}" ל${dayName(date)}${atHour(command.hour?.time)}${every}${until}?`, () =>
      createEvent({ ...command, title }),
    );
  }

  /** `until` is the end of what returns, and otherwise the last day. An hour that it ends at is only in its notes. */
  async function createEvent({ title, date, type, hebrew, repeat, until, hour }) {
    const yearly = repeat ? repeat === 'yearly' : EVENT_TYPES[type].yearly && !until;
    const calendar = yearly && hebrew ? 'hebrew' : 'gregorian';
    const event = await eventsApi.create(journal.spaceId, {
      ...{ type, title, date: toIsoDate(date), yearly, calendar },
      ...(repeat && !yearly && { repeat, ...(until && { repeatUntil: toIsoDate(until) }) }),
      ...(until && !repeat && { endDate: toIsoDate(until) }),
      ...(hour && { time: hour.time, ...(hour.until && { notes: `עד ${hour.until}` }) }),
      clientKey: newUuid(),
    });
    changed(date);
    const share = async () => {
      await eventsApi.move(event.spaceId, event.id, journal.coupleSpace.id);
      journal.refreshData();
      return { text: 'שותף, ועכשיו הוא מופיע גם ביומן הזוגי.' };
    };
    const when = `${dayName(date)}${atHour(hour?.time)}`;
    let set = `נקבע ל${when}`;
    if (repeat) set += `, ומשם ${EVERY[repeat]}${until && !yearly ? ` עד ${dayName(until)}` : ''}`;
    else if (until) set = `נקבע מ${when} עד ${dayName(until)}`;
    if (hour?.until) set += `, ובהערות כתוב: עד ${hour.until}`;
    return {
      text: `${set}.`,
      events: [onDay(event, date)],
      buttons: [
        // "ב-8" may be either
        ...(hour?.other ? [{ label: `לא, ב־${hour.other}`, run: () => moveEvent(event, { time: hour.other }) }] : []),
        { label: 'ביטול', run: () => deleteEvent(event, 'בוטל.') },
        ...(journal.isPrivate ? [{ label: 'לשתף ביומן הזוגי', run: share }] : []),
      ],
    };
  }

  function changed(date) {
    journal.refreshData();
    if (date) journal.showDay(date);
  }

  /** The one event that was meant, when it's clear, and otherwise a question. */
  function withEvent(command, then) {
    const events = matchingEvents(journal.events, command);
    if (!events.length) return { ...answer({ action: 'upcoming' }), text: 'לא מצאתי אירוע כזה. זה מה שקבוע:' };
    if (events.length === 1) return then(events[0]);
    return {
      text: 'לאיזה מהם הכוונה?',
      buttons: events.slice(0, SHOWN).map((event) => ({
        label: `${event.title} · ${dayName(event.next)}${atHour(event.time)}`,
        run: () => then(event),
      })),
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
    const hour = command.hour?.time;
    return withEvent(command, (event) => {
      if (!command.to && !hour)
        return askWhen(`לאיזה יום להעביר את "${event.title}"?`, (said) =>
          moveEvent(event, { date: said.date, time: said.hour?.time }),
        );
      const to = [command.to && `ל${dayName(command.to)}`, hour && `${command.to ? 'ב' : 'ל'}־${hour}`];
      return onceSure(command, `להעביר את "${event.title}" ${to.filter(Boolean).join(' ')}?`, () =>
        moveEvent(event, { date: command.to, time: hour }),
      );
    });
  }

  /**
   * Saves the event's day, its hour or both (the server moves the last day of a holiday with the first). If someone changed
   * it since it was shown here, what to say instead (`changedMeanwhile`).
   */
  async function saveWhen(event, { date, time }) {
    const change = { ...(date && { date: toIsoDate(date) }), ...(time !== undefined && { time }) };
    try {
      return { moved: await eventsApi.update(event.spaceId, event.id, { ...change, revision: event.revision }) };
    } catch (err) {
      if (err.details?.code !== 'edit_conflict') throw err;
      journal.refreshData();
      const { current } = err.details;
      const next = nextOccurrence(current) ?? parseIsoDate(current.date);
      const changedMeanwhile = (again) => ({
        text: `האירוע השתנה בינתיים: "${current.title}", ${whenIs(onDay(current, next))}. להעביר אותו בכל זאת?`,
        buttons: [{ label: 'כן, להעביר', run: () => again({ ...current, next }) }],
      });
      return { changedMeanwhile };
    }
  }

  /** `to`: { date, time }, the one that isn't there stays as it was. */
  async function moveEvent(event, to) {
    const { moved, changedMeanwhile } = await saveWhen(event, to);
    if (changedMeanwhile) return changedMeanwhile((current) => moveEvent(current, to));
    changed(to.date);
    const before = {
      ...(to.date && { date: parseIsoDate(event.date) }),
      ...(to.time !== undefined && { time: event.time ?? null }),
    };
    const undo = async () => {
      const back = await saveWhen(moved, before);
      if (back.changedMeanwhile) return back.changedMeanwhile((current) => moveEvent(current, before));
      changed(to.date && event.next);
      return { text: to.date ? 'האירוע חזר לתאריך הקודם.' : 'השעה חזרה להיות כמו שהייתה.' };
    };
    const day = to.date ?? nextOccurrence(moved);
    const where = to.date ? `ל${dayName(to.date)}${atHour(to.time)}` : `ל־${to.time}`;
    return { text: `עבר ${where}.`, events: [onDay(moved, day)], buttons: [{ label: 'ביטול', run: undo }] };
  }
}
