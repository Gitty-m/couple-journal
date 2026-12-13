import { useSearchParams } from 'react-router-dom';
import { parseIsoDate, startOfToday, toIsoDate } from '../../utils/dates.js';
import { CALENDAR_VIEWS, DEFAULT_VIEW } from './calendarViews.js';

function readDate(value) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') && parseIsoDate(value);
  return date && !Number.isNaN(date.getTime()) ? date : startOfToday();
}

/**
 * Where the calendar is: its `view`, the `anchor` date, and `show(view, date)` to go elsewhere. Kept in the URL
 * (?view=month&date=2026-10-25), so refresh and back keep the user's place.
 */
export function useCalendarPlace() {
  const [params, setParams] = useSearchParams();
  const view = CALENDAR_VIEWS[params.get('view')] ? params.get('view') : DEFAULT_VIEW;
  const show = (nextView, date) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set('view', nextView);
        next.set('date', toIsoDate(date));
        return next;
      },
      { replace: true },
    );
  return { view, anchor: readDate(params.get('date')), show };
}
