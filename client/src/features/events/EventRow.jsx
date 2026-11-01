import { getEventType } from '../../constants/eventTypes.js';
import { useSpace } from '../../context/SpaceContext.jsx';
import { formatDate, formatWeekdayDate } from '../../utils/dates.js';
import { occurrenceSuffix } from './occurrenceSuffix.js';

function DaysLeft({ daysLeft }) {
  if (daysLeft === 0) return <><b>🎉</b>היום</>;
  if (daysLeft === 1) return <><b>1</b>מחר</>;
  return <><b>{daysLeft}</b>ימים</>;
}

/** An upcoming event (with `next` and `daysLeft`) or a past one (`past`). */
export default function EventRow({ event, past = false, onClick }) {
  const type = getEventType(event.type);
  const label = useSpace().itemLabel(event);
  return (
    <button type="button" className="row" onClick={onClick}>
      <span className="badge">{type.emoji}</span>
      <span className="body">
        <span className="title">{event.title}</span>
        <span className="sub">
          {past ? formatDate(event.date) : formatWeekdayDate(event.next) + occurrenceSuffix(event, event.next)}
          {label && ` · ${label}`}
        </span>
      </span>
      {!past && (
        <span className="side">
          <DaysLeft daysLeft={event.daysLeft} />
        </span>
      )}
    </button>
  );
}
