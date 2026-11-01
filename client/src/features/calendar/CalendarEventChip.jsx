import { getEventType } from '../../constants/eventTypes.js';

/** A compact event inside a calendar cell. Opens the event for editing. */
export default function CalendarEventChip({ occurrence, onOpen }) {
  const { event } = occurrence;
  return (
    <button type="button" className="cal-chip" onClick={() => onOpen(event)} title={event.title}>
      <span aria-hidden="true">{getEventType(event.type).emoji}</span>
      <span className="cal-chip-title">{event.title}</span>
    </button>
  );
}
