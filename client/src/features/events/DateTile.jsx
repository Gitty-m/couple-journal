import { toneOf } from '../../constants/eventTypes.js';
import { formatDate, parseIsoDate } from '../../utils/dates.js';

/**
 * A date as a little calendar page: the month on a band in the event type's tone, the day in serif, the weekday.
 * Decorative: the row or card it sits in says the date in words.
 */
export default function DateTile({ date, type }) {
  const day = typeof date === 'string' ? parseIsoDate(date) : date;
  return (
    <span className={`date-tile ${toneOf(type)}`} aria-hidden="true">
      <span className="dt-month">{formatDate(day, { month: 'short' })}</span>
      <b>{day.getDate()}</b>
      <span className="dt-day">{formatDate(day, { weekday: 'short' })}</span>
    </span>
  );
}
