import { getEventType, toneOf } from '../../constants/eventTypes.js';
import { useSpace } from '../../context/SpaceContext.jsx';
import { formatDate, formatWeekdayDate, relativeDayLabel } from '../../utils/dates.js';
import { formatHebrewDay } from '../../utils/hebrewDate.js';
import Icon from '../../components/common/Icon.jsx';
import DateTile from './DateTile.jsx';
import { occurrenceSuffix } from './occurrenceSuffix.js';

const REPEATS = { weekly: 'כל שבוע', monthly: 'כל חודש' };

/** An upcoming event (with `next` and `daysLeft`) or a past one (`past`). */
export default function EventRow({ event, past = false, onClick }) {
  const type = getEventType(event.type);
  const label = useSpace().itemLabel(event);
  const when = past
    ? formatDate(event.date)
    : [
        formatWeekdayDate(event.next),
        event.yearly && event.calendar === 'hebrew' && formatHebrewDay(event.next),
        !event.yearly && REPEATS[event.repeat],
      ]
        .filter(Boolean)
        .join(' · ') + occurrenceSuffix(event, event.next);
  return (
    <button type="button" className={`row event-row ${toneOf(event.type)}`} onClick={onClick}>
      <DateTile date={past ? event.date : event.next} type={event.type} />
      <span className="body">
        <span className="title">{event.title}</span>
        <span className="sub">
          <Icon name={type.icon} size={14} />
          <span className="sub-text">
            {when}
            {label && ` · ${label}`}
          </span>
        </span>
      </span>
      {!past && (
        <span className={event.daysLeft <= 1 ? 'days-pill soon' : 'days-pill'}>{relativeDayLabel(event.daysLeft)}</span>
      )}
    </button>
  );
}
