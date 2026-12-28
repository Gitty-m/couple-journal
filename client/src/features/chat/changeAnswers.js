import { eventsApi } from '../../api/events.api.js';
import {
  addDays,
  addMonths,
  formatDate,
  movedTo,
  nextOccurrence,
  parseIsoDate,
  startOfToday,
  startOfWeek,
  toIsoDate,
} from '../../utils/dates.js';
import { EVERY, atHour, dayName, isSeries, onDay, onceSure, whenIs } from './answerParts.js';
import { askFor, askHourIn, askWhen, timely } from './askWhen.js';
import { lastOf } from './lengthWords.js';
import { DAYTIME, EVENING, any } from './vocabulary.js';

const MOVE_ANYWAY = ['להעביר אותו בכל זאת?', 'כן, להעביר'];
const DAY_MINUTES = 24 * 60;
const inMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const asTime = (minutes) => [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, '0')).join(':');

/** The next day of the month `day`, from `start` on: "עד ה-9" of a holiday that begins on February 3. */
function dayAfter(start, day) {
  let date = start;
  while (date.getDate() !== day) date = addDays(date, 1);
  return date;
}

const later = (date, { days, months }) => addDays(addMonths(date, months), days);

const NOON = '12:00';
const FIRST_HOUR = '07:00';

/** An hour that may be either ("ל-8"), on the half of the day that the event is in now, or that its kind is in. */
function besideNow(event, hour) {
  if (!hour?.other || hour.other < FIRST_HOUR) return hour;
  const isLate = event.time ? event.time >= NOON : any(event.title, EVENING) && !any(event.title, DAYTIME);
  const isKept = event.time || isLate; // With neither, as it was understood
  return isKept && hour.time >= NOON !== isLate ? { ...hour, time: hour.other, other: hour.time } : hour;
}

/** The same day of the week, next week. */
const inNextWeek = (event) => {
  const day = nextOccurrence(event) ?? parseIsoDate(event.date);
  return addDays(startOfWeek(startOfToday()), 7 + day.getDay());
};

/** The end that the chat wrote in the notes ("עד 20:00") moves with the hour. Whatever else is written there stays. */
function notesMoved(event, time) {
  const [, end] = /^עד (\d{1,2}:\d{2})$/.exec(event.notes ?? '') ?? [];
  if (!end || !event.time || !time) return {};
  const minutes = inMinutes(end.padStart(5, '0')) + inMinutes(time) - inMinutes(event.time);
  return { notes: `עד ${asTime((minutes + DAY_MINUTES) % DAY_MINUTES)}` };
}

/** Where something moves, in a sentence: " ליום רביעי, 30 בדצמבר, ב־18:00". */
const whereTo = ({ date, time }) => `${date ? ` ל${dayName(date)}` : ''}${date && time ? ',' : ''}${atHour(time)}`;

/** "תדחה בשעה", "תקדים ביומיים": where that is. */
function movedBy(event, by) {
  const base = parseIsoDate(event.date);
  if (!by.minutes) return { date: later(base, by) };
  const minutes = inMinutes(event.time) + by.minutes;
  const days = Math.floor(minutes / DAY_MINUTES);
  return { ...(days && { date: addDays(base, days) }), time: asTime(minutes - days * DAY_MINUTES) };
}

/** Changing when an event is, and until when. `withEvent` and `changed` are those of eventAnswers. */
export function changeAnswers(journal, { withEvent, changed }) {
  return { move, stretch, moveEvent };

  function move(command) {
    const { until, by } = command;
    return withEvent(command, (event) => {
      const hour = besideNow(event, command.hour);
      const to = command.toNextWeek ? inNextWeek(event) : command.to;
      const askHour = () =>
        askFor(
          `לאיזו שעה להעביר את "${event.title}"?`,
          (said) => said.hour && moveAll(event, besideNow(event, said.hour)),
        );
      if (by) return by.minutes && !event.time ? askHour() : moveAll(event, movedBy(event, by));
      if (hour?.isAsked && !to) return askHour();
      if (hour?.time === null) return moveAll(event, { time: null });
      if (!to && !hour && !command.part)
        return askWhen(`לאיזה יום להעביר את "${event.title}"?`, (said) =>
          moveAll(event, { ...besideNow(event, said.hour), date: said.date }),
        );
      if (command.part) return askThatHour(event, command);
      const day = to ?? nextOccurrence(event);
      const meant = timely(day, hour);
      const target = { ...((to || meant.date > day) && { date: meant.date }), until, ...meant.hour };
      if (command.isStart && to && event.endDate && toIsoDate(to) < event.endDate)
        target.until = parseIsoDate(event.endDate);
      const where = [target.date && `ל${dayName(target.date)}`, target.time && `ל־${target.time}`].filter(Boolean);
      return onceSure(command, `להעביר את "${event.title}" ${where.join(', ')}?`, () => moveAll(event, target));
    });
  }

  /** "לשבת בצהריים": the hour is asked for, or it goes without one. */
  function askThatHour(event, { to, part, until }) {
    const day = to ? { date: to, until } : {};
    const asked = askHourIn(part, ({ time }) => moveAll(event, { ...day, time }));
    if (!to) return asked;
    const without = { label: 'בלי שעה', run: () => moveAll(event, { ...day, ...(event.time && { time: null }) }) };
    return { ...asked, text: `להעביר ל${dayName(to)}. ${asked.text}`, buttons: [without] };
  }

  /** What returns every week or month is one event: it moves on all of its days, so that is said and asked first. */
  function moveAll(event, target) {
    if (!isSeries(event)) return moveEvent(event, target);
    return {
      text: `"${event.title}" חוזר ${EVERY[event.repeat]}, וכל החזרות שלו עוברות יחד${whereTo(target)}. להעביר את כולן?`,
      buttons: [{ label: 'כן, את כולן', run: () => moveEvent(event, target) }],
    };
  }

  /**
   * Saves a change of the event. If someone changed it since it was shown here, what to say instead (`changedMeanwhile`,
   * given what to do with the event as it is now, or nothing when there's nothing to do).
   */
  async function save(event, change) {
    try {
      return { saved: await eventsApi.update(event.spaceId, event.id, { ...change, revision: event.revision }) };
    } catch (err) {
      if (err.details?.code !== 'edit_conflict') throw err;
      journal.refreshData();
      const { current } = err.details;
      const next = nextOccurrence(current) ?? parseIsoDate(current.date);
      const changedMeanwhile = (again, [question, yes] = MOVE_ANYWAY) => ({
        text: `האירוע השתנה בינתיים: "${current.title}", ${whenIs(onDay(current, next))}. ${question}`,
        ...(again && { buttons: [{ label: yes, run: () => again({ ...current, next }) }] }),
      });
      return { changedMeanwhile };
    }
  }

  /**
   * Changes the event, with a button that undoes it. `changeOf(event)` is what to save, `say(event)` what to answer. When
   * the event changed meanwhile: `again(event)` does it on the new one, and `anyway` asks whether to. With `again`, what was
   * there before may no longer fit, so there's no undoing it.
   */
  async function change(event, changeOf, { say, undone, again, anyway }) {
    const fields = changeOf(event);
    const { saved, changedMeanwhile } = await save(event, fields);
    if (changedMeanwhile)
      return changedMeanwhile(again ?? ((current) => change(current, changeOf, { say, undone })), anyway);
    const day = nextOccurrence(saved) ?? parseIsoDate(saved.date);
    changed(fields.date && parseIsoDate(fields.date));
    const before = Object.fromEntries(
      Object.keys(fields).map((key) => [key, event[key] ?? (key === 'notes' ? '' : null)]),
    );
    const undo = async () => {
      const back = await save(saved, before);
      if (back.changedMeanwhile && again) return back.changedMeanwhile(null, ['לכן אי אפשר לבטל מכאן.']);
      if (back.changedMeanwhile)
        return back.changedMeanwhile((current) => change(current, () => before, { say: () => undone, undone }));
      changed(before.date && event.next);
      return { text: undone };
    };
    return { text: say(saved), events: [onDay(saved, day)], buttons: [{ label: 'ביטול', run: undo }] };
  }

  /**
   * `to`: { date, until, time, other }: what isn't there stays as it was, a holiday as long as it was, and with a null hour it
   * has none. `other`: the hour that may have been meant instead.
   */
  async function moveEvent(event, { date, until, time, other }) {
    const changeOf = (now) => ({
      ...(date && movedTo(toIsoDate(date), now)),
      ...(until && { endDate: toIsoDate(until) }),
      ...(time !== undefined && { time, ...notesMoved(now, time) }),
    });
    const say = () => {
      if (time === null) return 'השעה ירדה, והאירוע ליום שלם.';
      if (date && isSeries(event))
        return `כל החזרות עברו. מעכשיו ${EVERY[event.repeat]}, החל מ${dayName(date)}${atHour(time)}.`;
      if (date) return `עבר ל${dayName(date)}${atHour(time)}${until ? `, עד ${dayName(until)}` : ''}.`;
      return `עבר ל־${time}.`;
    };
    const moved = { event };
    const saying = (saved) => {
      moved.event = saved;
      return say();
    };
    const undone = date ? 'האירוע חזר לתאריך הקודם.' : 'השעה חזרה להיות כמו שהייתה.';
    const answer = await change(event, changeOf, { say: saying, undone });
    if (!other || moved.event === event) return answer;
    const instead = { label: `לא, ב־${other}`, run: () => moveEvent(moved.event, { time: other }) };
    return { ...answer, buttons: [instead, ...answer.buttons] };
  }

  /** The last day of a holiday, or of what returns every week or month: `until`, or by how long. */
  function stretch(command) {
    return withEvent(command, (event) => {
      if (event.yearly) return { text: 'מה שחוזר כל שנה הוא תמיד ליום אחד.' };
      const ask = () => askFor(`עד מתי "${event.title}"?`, (said) => setEnd(event, () => said.date));
      if (command.until) return setEnd(event, () => command.until);
      if (command.untilDay) return setEnd(event, ({ date }) => dayAfter(parseIsoDate(date), command.untilDay));
      if (command.isOff) return setEnd(event, ({ date }) => (event.repeat ? null : parseIsoDate(date)));
      if (event.repeat || !(command.length || command.by)) return ask();
      return setEnd(event, ({ date, endDate }) =>
        command.length ? lastOf(parseIsoDate(date), command.length) : later(parseIsoDate(endDate ?? date), command.by),
      );
    });
  }

  /** `endOf(event)`: its last day, from how the event is now. Null: what returns has no end. */
  function setEnd(event, endOf) {
    const start = parseIsoDate(event.date);
    const until = endOf(event);
    const day = until && toIsoDate(until);
    if (until && until < start) return { text: `"${event.title}" ב${formatDate(start)}, והסוף צריך להיות אחרי זה.` };
    const isOneDay = !event.repeat && day === event.date;
    const changeOf = () => (event.repeat ? { repeatUntil: day } : { endDate: isOneDay ? null : day });
    const say = () => {
      if (!until) return 'עודכן: בלי תאריך סיום.';
      return isOneDay ? 'עודכן: ליום אחד.' : `עודכן: עד ${dayName(until)}.`;
    };
    return change(event, changeOf, {
      say,
      undone: 'הסיום חזר להיות כמו שהיה.',
      again: (current) => setEnd(current, endOf),
      anyway: ['לשנות את הסיום בכל זאת?', 'כן, לשנות'],
    });
  }
}
