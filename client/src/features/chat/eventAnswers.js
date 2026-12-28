import { eventsApi } from '../../api/events.api.js';
import { trashApi } from '../../api/trash.api.js';
import { EVENT_TYPES } from '../../constants/eventTypes.js';
import { isSameDay, nextOccurrence, toIsoDate, upcomingEvents } from '../../utils/dates.js';
import { newUuid } from '../../utils/uuid.js';
import { EVERY, SHOWN, atHour, dayName, isSeries, onDay, onceSure, whenIs } from './answerParts.js';
import { askHourIn, askWhen, timely } from './askWhen.js';
import { changeAnswers } from './changeAnswers.js';
import { lastOf } from './lengthWords.js';
import { matchingEvents } from './matching.js';
import { typeOf } from './vocabulary.js';

const MAX_TITLE = 100;

const removeQuestion = (event) =>
  isSeries(event) ? `"${event.title}" חוזר ${EVERY[event.repeat]}. לבטל את כל החזרות שלו?` : 'לבטל את האירוע?';

/** "נקבע למחר ב־18:00, ומשם כל שבוע". */
function whatWasSet({ date, repeat, until, hour }) {
  const when = `${dayName(date)}${atHour(hour?.time)}`;
  let set = `נקבע ל${when}`;
  if (repeat) set += `, ומשם ${EVERY[repeat]}${until && repeat !== 'yearly' ? ` עד ${dayName(until)}` : ''}`;
  else if (until) set = `נקבע מ${when} עד ${dayName(until)}`;
  return hour?.until ? `${set}, ובהערות כתוב: עד ${hour.until}` : set;
}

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
    const there = alreadyThere(command, title);
    if (there) return changeInstead(there, { ...command, title });
    return setIt({ ...command, title });
  }

  /** "הקניות מחר ב-21:00": of "קניות" that is there on that day, at another hour or until another day. */
  function alreadyThere({ date, hour, until, repeat }, title) {
    if (repeat || !(hour || until) || !/^ה\S/.test(title)) return null;
    const names = [title, title.slice(1)];
    const [event, another] = upcomingEvents(journal.events).filter(
      (one) => names.includes(one.title) && isSameDay(one.next, date),
    );
    return another ? null : event;
  }

  function changeInstead(event, command) {
    const { hour, until } = command;
    const hourText = hour ? ` ל־${hour.time}` : '';
    const untilText = until ? ` עד ${dayName(until)}` : '';
    return {
      text: `"${event.title}" כבר ביומן ל${whenIs(event)}. לשנות${hourText}${untilText}?`,
      buttons: [
        { label: 'כן, לשנות', run: () => moveEvent(event, { ...hour, until }) },
        { label: 'לא, אירוע חדש', run: () => setIt({ ...command, unsure: false }) },
      ],
    };
  }

  function setIt(command) {
    const { title, date } = command;
    const every = command.repeat ? `, ${EVERY[command.repeat]}` : '';
    const until = command.until ? ` עד ${dayName(command.until)}` : '';
    return onceSure(command, `לקבוע "${title}" ל${dayName(date)}${atHour(command.hour?.time)}${every}${until}?`, () =>
      createEvent(command),
    );
  }

  /** `until` is the end of what returns, and otherwise the last day. An hour that it ends at is only in its notes. */
  async function createEvent({ title, date, type, hebrew, repeat, until, hour, part }) {
    const yearly = repeat ? repeat === 'yearly' : EVENT_TYPES[type].yearly && !until;
    const calendar = yearly && hebrew ? 'hebrew' : 'gregorian';
    const event = await eventsApi.create(journal.spaceId, {
      ...{ type, title, date: toIsoDate(date), yearly, calendar },
      ...(repeat && !yearly && { repeat, ...(until && { repeatUntil: toIsoDate(until) }) }),
      ...(until && !repeat && { endDate: toIsoDate(until) }),
      ...(hour && { time: hour.time, ...(hour.until && { notes: `עד ${hour.until}` }) }),
      clientKey: newUuid(),
    });
    // Every year from now on: a birthday on February 29 is first on the 28th of this one
    const day = (yearly && nextOccurrence(event)) || date;
    changed(day);
    const share = async () => {
      await eventsApi.move(event.spaceId, event.id, journal.coupleSpace.id);
      journal.refreshData();
      const takeBack = async () => {
        await eventsApi.move(journal.coupleSpace.id, event.id, event.spaceId);
        journal.refreshData();
        return { text: 'השיתוף בוטל, והאירוע רק ביומן שלך.' };
      };
      return {
        text: 'שותף, ועכשיו הוא מופיע גם ביומן הזוגי.',
        buttons: [{ label: 'ביטול השיתוף', run: takeBack }],
      };
    };
    // "מחר בערב": the day is set, and the hour is still to be said
    const askHour = part && !hour && askHourIn(part, (said) => moveEvent(event, said));
    return {
      text: `${whatWasSet({ date: day, repeat, until, hour })}.${askHour ? ` ${askHour.text}` : ''}`,
      ...(askHour && { next: askHour.next }),
      events: [onDay(event, day)],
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
    if (!events.length && command.orAdd)
      return add({ action: 'add', type: command.type ?? 'other', ...command.orAdd, unsure: true });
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
      text: `${removeQuestion(event)}${journal.isPrivate && journal.isSharedItem(event) ? ' הוא יימחק גם מהיומן הזוגי.' : ''}`,
      events: [event],
      buttons: [
        {
          label: isSeries(event) ? 'כן, לבטל הכול' : 'כן, לבטל',
          run: () => deleteEvent(event, 'בוטל, ועבר לסל המחזור.'),
        },
      ],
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
