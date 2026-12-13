import { daysUntil, formatDate, formatWeekdayDate } from '../../utils/dates.js';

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

/** An event as the rows show it, on one of its days. */
export const onDay = (event, date) => ({ ...event, next: date, daysLeft: daysUntil(date) });

/** Asks first, when it isn't clear that this is what was meant. */
export const onceSure = (command, question, act) =>
  command.unsure ? { text: question, buttons: [{ label: 'כן', run: act }] } : act();
