import { getEventType } from '../../constants/eventTypes.js';
import { useSpace } from '../../context/SpaceContext.jsx';
import { occurrenceSuffix } from '../events/occurrenceSuffix.js';

/** An event on a given day, in the day agenda. */
export default function CalendarEventRow({ occurrence, onOpen }) {
  const { event, date } = occurrence;
  const type = getEventType(event.type);
  const label = useSpace().itemLabel(event);

  return (
    <button type="button" className="row" onClick={() => onOpen(event)}>
      <span className="badge">{type.emoji}</span>
      <span className="body">
        <span className="title">{event.title}</span>
        <span className="sub">
          {type.label + occurrenceSuffix(event, date)}
          {label && ` · ${label}`}
        </span>
      </span>
    </button>
  );
}
