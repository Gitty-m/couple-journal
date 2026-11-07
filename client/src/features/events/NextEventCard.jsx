import { getEventType } from '../../constants/eventTypes.js';
import { formatWeekdayDate, relativeDayLabel } from '../../utils/dates.js';
import Icon from '../../components/common/Icon.jsx';
import DateTile from './DateTile.jsx';

export default function NextEventCard({ event, onAdd }) {
  if (!event) {
    return (
      <button type="button" className="card next" onClick={onAdd}>
        <span className="next-empty-icon">
          <Icon name="calendar" size={26} />
        </span>
        <span className="info">
          <span className="title">עוד אין אירועים</span>
          <span className="next-when">הוסיפו יום נישואין, יום הולדת או דייט קרוב</span>
        </span>
      </button>
    );
  }

  const type = getEventType(event.type);
  return (
    <div className="card next">
      <DateTile date={event.next} type={event.type} />
      <div className="info">
        <span className="next-top">
          <span className="eyebrow">האירוע הקרוב</span>
          <span className={event.daysLeft <= 1 ? 'days-pill soon' : 'days-pill'}>{relativeDayLabel(event.daysLeft)}</span>
        </span>
        <h3>{event.title}</h3>
        <span className="next-when">
          <Icon name={type.icon} size={15} />
          {formatWeekdayDate(event.next)}
        </span>
      </div>
    </div>
  );
}
