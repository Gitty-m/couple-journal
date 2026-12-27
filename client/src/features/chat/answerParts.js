import { daysUntil, formatDate, formatWeekdayDate, lastDayOf, withNext } from '../../utils/dates.js';

/** How many things one answer shows. */
export const SHOWN = 4;

/** A day as it's said in a sentence: "היום", "מחר", or its name and date. */
export function dayName(date) {
  const left = daysUntil(date);
  if (left === 0) return 'היום';
  if (left === 1) return 'מחר';
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return sameYear
    ? formatWeekdayDate(date)
    : formatDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/** " ב־18:00", or nothing. */
export const atHour = (time) => (time ? ` ב־${time}` : '');

/** How something returns, in words. */
export const EVERY = { weekly: 'כל שבוע', monthly: 'כל חודש', yearly: 'כל שנה' };

/** Every week or month: one event for all of its days, which change together. */
export const isSeries = (event) => Boolean(event.repeat && !event.yearly);

/** An event as the rows show it, on one of its days. */
export const onDay = withNext;

/** When an event is, in a sentence: "מחר ב־18:00", "עכשיו, עד יום ראשון, 3 בינואר". */
export function whenIs({ next, time, endDate, date, ongoing }) {
  const until = endDate ? `עד ${dayName(lastDayOf({ date, endDate }))}` : '';
  if (ongoing) return `עכשיו, ${until}`;
  return `${dayName(next)}${atHour(time)}${until && `, ${until}`}`;
}

/** Asks first, when it isn't clear that this is what was meant. */
export const onceSure = (command, question, act) =>
  command.unsure ? { text: question, buttons: [{ label: 'כן', run: act }] } : act();
