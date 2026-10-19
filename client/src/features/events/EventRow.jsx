import { getEventType } from '../../constants/eventTypes.js';
import { formatDate, formatWeekdayDate, occurrenceNumber } from '../../utils/dates.js';

function occurrenceSuffix(event) {
  const n = occurrenceNumber(event);
  if (n <= 0) return '';
  return event.type === 'birthday' ? ` · ${n}` : ` · ${n} שנים`;
}

function DaysLeft({ daysLeft }) {
  if (daysLeft === 0) return <><b>🎉</b>היום</>;
  if (daysLeft === 1) return <><b>1</b>מחר</>;
  return <><b>{daysLeft}</b>ימים</>;
}

/** An upcoming event (with `next` and `daysLeft`) or a past one (`past`). */
export default function EventRow({ event, past = false, onClick }) {
  const type = getEventType(event.type);
  return (
    <button type="button" className="row" onClick={onClick}>
      <span className="badge">{type.emoji}</span>
      <span className="body">
        <span className="title">{event.title}</span>
        <span className="sub">{past ? formatDate(event.date) : formatWeekdayDate(event.next) + occurrenceSuffix(event)}</span>
      </span>
      {!past && (
        <span className="side">
          <DaysLeft daysLeft={event.daysLeft} />
        </span>
      )}
    </button>
  );
}
