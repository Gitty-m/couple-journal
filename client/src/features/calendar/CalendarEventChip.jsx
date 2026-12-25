import { toneOf } from '../../constants/eventTypes.js';

/** A compact event inside a calendar cell: a dot in its type's tone, its hour and its name. Opens the event for editing. */
export default function CalendarEventChip({ occurrence, onOpen }) {
  const { event } = occurrence;
  return (
    <button
      type="button"
      className={`cal-chip ${toneOf(event.type)}${event.time ? ' with-hour' : ''}`}
      onClick={() => onOpen(event)}
      title={event.time ? `${event.time} ${event.title}` : event.title}
    >
      <span className="cal-chip-dot" aria-hidden="true" />
      {event.time && <span className="cal-chip-time">{event.time}</span>}
      <span className="cal-chip-title">{event.title}</span>
    </button>
  );
}
