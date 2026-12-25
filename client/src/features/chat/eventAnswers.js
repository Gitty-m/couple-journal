import { eventsApi } from '../../api/events.api.js';
import { trashApi } from '../../api/trash.api.js';
import { EVENT_TYPES } from '../../constants/eventTypes.js';
import { addDays, formatDate, nextOccurrence, parseIsoDate, startOfToday, toIsoDate } from '../../utils/dates.js';
import { newUuid } from '../../utils/uuid.js';
import { SHOWN, dayName, onDay, onceSure } from './answerParts.js';
import { findDates, plainText } from './dateWords.js';
import { matchingEvents } from './matching.js';
import { typeOf } from './vocabulary.js';

const MAX_TITLE = 100;
const EVERY = { weekly: 'כל שבוע', monthly: 'כל חודש', yearly: 'כל שנה' };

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
      if (isNewRequest) return null;
      const text = plainText(input);
      const [said] = [text, `ב${text}`].flatMap((words) => findDates(words, { today })); // Also "שבת" by itself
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
    const nameIt = (input, other) =>
      other && other.action !== 'add' ? null : add({ ...command, title: input.trim(), type: typeOf(input) ?? type });
    if (!title) return { text: `מה קובעים ל${dayName(date)}?`, next: nameIt };
    if (!date)
      return askWhen(`מתי לקבוע את "${title}"?`, (said) =>
        add({ ...command, title, date: said.date, hebrew: said.hebrew, unsure: false }),
      );
    const every = command.repeat ? `, ${EVERY[command.repeat]}` : '';
    const until = command.until ? ` עד ${dayName(command.until)}` : '';
    return onceSure(command, `לקבוע "${title}" ל${dayName(date)}${every}${until}?`, () =>
      createEvent({ ...command, title }),
    );
  }

  /** An event has one day. Of one that goes on (`until`, with no repeat) it's the first, and its notes say the last. */
  async function createEvent({ title, date, type, hebrew, repeat, until }) {
    const yearly = repeat ? repeat === 'yearly' : EVENT_TYPES[type].yearly;
    const calendar = yearly && hebrew ? 'hebrew' : 'gregorian';
    const event = await eventsApi.create(journal.spaceId, {
      ...{ type, title, date: toIsoDate(date), yearly, calendar },
      ...(repeat && !yearly && { repeat, ...(until && { repeatUntil: toIsoDate(until) }) }),
      ...(until && !repeat && { notes: `עד ${formatDate(until)}` }),
      clientKey: newUuid(),
    });
    changed(date);
    const share = async () => {
      await eventsApi.move(event.spaceId, event.id, journal.coupleSpace.id);
      journal.refreshData();
      return { text: 'שותף, ועכשיו הוא מופיע גם ביומן הזוגי.' };
    };
    let more = '';
    if (repeat) more = `, ומשם ${EVERY[repeat]}${until && !yearly ? ` עד ${dayName(until)}` : ''}`;
    else if (until) more = `, ובהערות כתוב: עד ${formatDate(until)}`;
    return {
      text: `נקבע ל${dayName(date)}${more}.`,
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

  /** The one event that was meant, when it's clear, and otherwise a question. */
  function withEvent(command, then) {
    const events = matchingEvents(journal.events, command);
    if (!events.length) return { ...answer({ action: 'upcoming' }), text: 'לא מצאתי אירוע כזה. זה מה שקבוע:' };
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

  /** Saves the event's date. If someone changed it since it was shown here, what to say instead (`changedMeanwhile`). */
  async function saveDate(event, date) {
    try {
      return { moved: await eventsApi.update(event.spaceId, event.id, { date, revision: event.revision }) };
    } catch (err) {
      if (err.details?.code !== 'edit_conflict') throw err;
      journal.refreshData();
      const { current } = err.details;
      const next = nextOccurrence(current) ?? parseIsoDate(current.date);
      const changedMeanwhile = (again) => ({
        text: `האירוע השתנה בינתיים: "${current.title}", ${dayName(next)}. להעביר אותו בכל זאת?`,
        buttons: [{ label: 'כן, להעביר', run: () => again({ ...current, next }) }],
      });
      return { changedMeanwhile };
    }
  }

  async function moveEvent(event, date) {
    const { moved, changedMeanwhile } = await saveDate(event, toIsoDate(date));
    if (changedMeanwhile) return changedMeanwhile((current) => moveEvent(current, date));
    changed(date);
    const undo = async () => {
      const back = await saveDate(moved, event.date);
      if (back.changedMeanwhile) return back.changedMeanwhile((current) => moveEvent(current, event.next));
      changed(event.next);
      return { text: 'האירוע חזר לתאריך הקודם.' };
    };
    return { text: `עבר ל${dayName(date)}.`, events: [onDay(moved, date)], buttons: [{ label: 'ביטול', run: undo }] };
  }
}
