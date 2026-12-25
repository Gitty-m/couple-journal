import { getEventType, toneOf } from '../../constants/eventTypes.js';
import { useSpace } from '../../context/SpaceContext.jsx';
import Icon from '../../components/common/Icon.jsx';
import { isSameDay, spanLabel } from '../../utils/dates.js';
import { occurrenceSuffix } from '../events/occurrenceSuffix.js';
import { dayOfSpan } from './weekBars.js';

/** An event on a given day, in the day agenda. */
export default function CalendarEventRow({ occurrence, day, onOpen }) {
  const { event, date, end } = occurrence;
  const type = getEventType(event.type);
  const label = useSpace().itemLabel(event);

  return (
    <button type="button" className="row" onClick={() => onOpen(event)}>
      <span className={`badge ${toneOf(event.type)}`}>
        <Icon name={type.icon} size={20} />
      </span>
      <span className="body">
        <span className="title">{event.title}</span>
        <span className="sub">
          {event.time && isSameDay(date, day) && `${event.time} · `}
          {type.label + occurrenceSuffix(event, date)}
          {end && ` · ${spanLabel(date, end)}, ${dayOfSpan(occurrence, day)}`}
          {label && ` · ${label}`}
        </span>
      </span>
    </button>
  );
}
