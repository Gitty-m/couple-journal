import { eventsApi } from '../../api/events.api.js';
import { trashApi } from '../../api/trash.api.js';
import { EVENT_TYPES } from '../../constants/eventTypes.js';
import { toIsoDate } from '../../utils/dates.js';
import { newUuid } from '../../utils/uuid.js';
import { SHOWN, atHour, dayName, onDay, onceSure } from './answerParts.js';
import { askWhen, timely } from './askWhen.js';
import { changeAnswers } from './changeAnswers.js';
import { lastOf } from './lengthWords.js';
import { matchingEvents } from './matching.js';
import { typeOf } from './vocabulary.js';

const MAX_TITLE = 100;
const EVERY = { weekly: 'כל שבוע', monthly: 'כל חודש', yearly: 'כל שנה' };

/** Setting, moving and deleting events. */
export function eventAnswers(journal, answer) {
  const { move, stretch, moveEvent } = changeAnswers(journal, { withEvent, changed });
  return { add, move, stretch, delete: remove };

  function add(said) {
    const command = { ...said, ...timely(said.date, said.hour) };
    if (command.length && command.date) command.until ??= lastOf(command.date, command.length);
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
}
