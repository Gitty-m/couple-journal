import { eventsApi } from '../../api/events.api.js';
import { addDays, addMonths, formatDate, movedTo, nextOccurrence, parseIsoDate, toIsoDate } from '../../utils/dates.js';
import { atHour, dayName, onDay, onceSure, whenIs } from './answerParts.js';
import { askFor, askWhen, timely } from './askWhen.js';
import { lastOf } from './lengthWords.js';

const DAY_MINUTES = 24 * 60;
const inMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const asTime = (minutes) => [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, '0')).join(':');

const later = (date, { days, months }) => addDays(addMonths(date, months), days);

/** The end that the chat wrote in the notes ("עד 20:00") moves with the hour. Whatever else is written there stays. */
function notesMoved(event, time) {
  const [, end] = /^עד (\d{1,2}:\d{2})$/.exec(event.notes ?? '') ?? [];
  if (!end || !event.time || !time) return {};
  const minutes = inMinutes(end.padStart(5, '0')) + inMinutes(time) - inMinutes(event.time);
  return { notes: `עד ${asTime((minutes + DAY_MINUTES) % DAY_MINUTES)}` };
}

/** Changing when an event is, and until when. `withEvent` and `changed` are those of eventAnswers. */
export function changeAnswers(journal, { withEvent, changed }) {
  return { move, stretch, moveEvent };

  function move(command) {
    const { to, until, hour, by } = command;
    return withEvent(command, (event) => {
      const askHour = () =>
        askFor(
          `לאיזו שעה להעביר את "${event.title}"?`,
          (said) => said.hour && moveEvent(event, { time: said.hour.time }),
        );
      if (by) return by.minutes && !event.time ? askHour() : moveEvent(event, movedBy(event, by));
      if (hour?.isAsked && !to) return askHour();
      if (hour?.time === null) return moveEvent(event, { time: null });
      if (!to && !hour)
        return askWhen(`לאיזה יום להעביר את "${event.title}"?`, (said) =>
          moveEvent(event, { date: said.date, time: said.hour?.time }),
        );
      const day = to ?? nextOccurrence(event);
      const meant = timely(day, hour);
      const target = { ...((to || meant.date > day) && { date: meant.date }), until, time: meant.hour?.time };
      const where = [target.date && `ל${dayName(target.date)}`, target.time && `ל־${target.time}`].filter(Boolean);
      return onceSure(command, `להעביר את "${event.title}" ${where.join(', ')}?`, () => moveEvent(event, target));
    });
  }

  /** "תדחה בשעה", "תקדים ביומיים": where that is. */
  function movedBy(event, by) {
    const base = parseIsoDate(event.date);
    if (!by.minutes) return { date: later(base, by) };
    const minutes = inMinutes(event.time) + by.minutes;
    const days = Math.floor(minutes / DAY_MINUTES);
    return { ...(days && { date: addDays(base, days) }), time: asTime(minutes - days * DAY_MINUTES) };
  }

  /**
   * Saves a change of the event. If someone changed it since it was shown here, what to say instead (`changedMeanwhile`,
   * given what to do again with the event as it is now).
   */
  async function save(event, change) {
    try {
      return { saved: await eventsApi.update(event.spaceId, event.id, { ...change, revision: event.revision }) };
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

  /** Changes the event, with a button that undoes it. `changeOf(event)` is what to save, `say(event)` what to answer. */
  async function change(event, changeOf, { say, undone }) {
    const fields = changeOf(event);
    const { saved, changedMeanwhile } = await save(event, fields);
    if (changedMeanwhile) return changedMeanwhile((current) => change(current, changeOf, { say, undone }));
    const day = nextOccurrence(saved) ?? parseIsoDate(saved.date);
    changed(fields.date && parseIsoDate(fields.date));
    const before = Object.fromEntries(
      Object.keys(fields).map((key) => [key, event[key] ?? (key === 'notes' ? '' : null)]),
    );
    const undo = async () => {
      const back = await save(saved, before);
      if (back.changedMeanwhile)
        return back.changedMeanwhile((current) => change(current, () => before, { say: () => undone, undone }));
      changed(before.date && event.next);
      return { text: undone };
    };
    return { text: say(saved), events: [onDay(saved, day)], buttons: [{ label: 'ביטול', run: undo }] };
  }

  /** `to`: { date, until, time }: what isn't there stays as it was, a holiday as long as it was, and with a null hour it has none. */
  function moveEvent(event, { date, until, time }) {
    const changeOf = (now) => ({
      ...(date && movedTo(toIsoDate(date), now)),
      ...(until && { endDate: toIsoDate(until) }),
      ...(time !== undefined && { time, ...notesMoved(now, time) }),
    });
    const say = () => {
      if (time === null) return 'השעה ירדה, והאירוע ליום שלם.';
      if (date) return `עבר ל${dayName(date)}${atHour(time)}${until ? `, עד ${dayName(until)}` : ''}.`;
      return `עבר ל־${time}.`;
    };
    return change(event, changeOf, { say, undone: date ? 'האירוע חזר לתאריך הקודם.' : 'השעה חזרה להיות כמו שהייתה.' });
  }

  /** The last day of a holiday, or of what returns every week or month: `until`, or by how long. */
  function stretch(command) {
    return withEvent(command, (event) => {
      if (event.yearly) return { text: 'מה שחוזר כל שנה הוא תמיד ליום אחד.' };
      const start = parseIsoDate(event.date);
      const ask = () => askFor(`עד מתי "${event.title}"?`, (said) => setEnd(event, { until: said.date }));
      if (command.until) return setEnd(event, command);
      if (event.repeat || !(command.length || command.by)) return ask();
      const end = parseIsoDate(event.endDate ?? event.date);
      const until = command.length ? lastOf(start, command.length) : later(end, command.by);
      return setEnd(event, { until });
    });
  }

  function setEnd(event, { until }) {
    const start = parseIsoDate(event.date);
    const day = toIsoDate(until);
    if (until < start) return { text: `"${event.title}" ב${formatDate(start)}, והסוף צריך להיות אחרי זה.` };
    const isOneDay = !event.repeat && day === event.date;
    const changeOf = () => (event.repeat ? { repeatUntil: day } : { endDate: isOneDay ? null : day });
    const say = () => (isOneDay ? 'עודכן: ליום אחד.' : `עודכן: עד ${dayName(until)}.`);
    return change(event, changeOf, { say, undone: 'הסיום חזר להיות כמו שהיה.' });
  }
}
