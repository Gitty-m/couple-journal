import { addDays, addMonths, formatDate, monthGridDays, startOfWeek } from '../../utils/dates.js';

function weekTitle(date) {
  const start = startOfWeek(date);
  const end = addDays(start, 6);
  const endLabel = formatDate(end, { day: 'numeric', month: 'long', year: 'numeric' });
  if (start.getMonth() === end.getMonth()) return `${start.getDate()}–${endLabel}`;
  return `${formatDate(start, { day: 'numeric', month: 'long' })} – ${endLabel}`;
}

/**
 * The calendar's views. Each one knows which dates it shows around an anchor date,
 * how far "previous" / "next" move, and its title.
 */
export const CALENDAR_VIEWS = {
  day: {
    label: 'יום',
    range: (date) => [date, date],
    step: (date, direction) => addDays(date, direction),
    title: (date) => formatDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
  },
  week: {
    label: 'שבוע',
    range: (date) => [startOfWeek(date), addDays(startOfWeek(date), 6)],
    step: (date, direction) => addDays(date, 7 * direction),
    title: weekTitle,
  },
  month: {
    label: 'חודש',
    range: (date) => {
      const days = monthGridDays(date.getFullYear(), date.getMonth());
      return [days[0], days[days.length - 1]];
    },
    step: (date, direction) => addMonths(date, direction),
    title: (date) => formatDate(date, { month: 'long', year: 'numeric' }),
  },
  year: {
    label: 'שנה',
    range: (date) => [new Date(date.getFullYear(), 0, 1), new Date(date.getFullYear(), 11, 31)],
    step: (date, direction) => addMonths(date, 12 * direction),
    title: (date) => String(date.getFullYear()),
  },
};

export const DEFAULT_VIEW = 'month';
