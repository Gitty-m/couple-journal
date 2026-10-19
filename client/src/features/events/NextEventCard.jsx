import { getEventType } from '../../constants/eventTypes.js';
import { formatWeekdayDate } from '../../utils/dates.js';

export default function NextEventCard({ event, onAdd }) {
  if (!event) {
    return (
      <button type="button" className="card next" onClick={onAdd}>
        <span className="countdown">
          <b>📅</b>
        </span>
        <span className="info">
          <span className="title">עוד אין אירועים</span>
          <small>הוסיפו יום נישואין, יום הולדת או דייט קרוב</small>
        </span>
      </button>
    );
  }

  const isToday = event.daysLeft === 0;
  return (
    <div className="card next">
      <div className="countdown">
        <b>{isToday ? '🎉' : event.daysLeft}</b>
        <span>{isToday ? 'היום' : 'ימים'}</span>
      </div>
      <div className="info">
        <small>האירוע הקרוב</small>
        <h3>
          {getEventType(event.type).emoji} {event.title}
        </h3>
        <small>{formatWeekdayDate(event.next)}</small>
      </div>
    </div>
  );
}
