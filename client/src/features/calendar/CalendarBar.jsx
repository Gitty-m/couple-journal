import { toneOf } from '../../constants/eventTypes.js';
import { spanLabel } from '../../utils/dates.js';

/**
 * An event that goes on for days, as one bar over all of its days in a week. It's drawn from its first day there (`bar`, from
 * weekBars); an end that isn't rounded means that it goes on in the week before or after. With no `onOpen` it's only a
 * line, for a month too narrow for names. `note`: which of its days it is, and `isLater`: not the first, where each day is by itself (styles/calendar.css).
 * `isOutside`: all of it is in days of another month.
 */
export default function CalendarBar({ bar, note, isLater = false, isOutside = false, onOpen }) {
  const { occurrence, days, startsBefore, goesOn } = bar;
  const { event, date, end } = occurrence;
  const props = {
    className: [
      'cal-bar',
      toneOf(event.type),
      startsBefore && 'starts-before',
      goesOn && 'goes-on',
      isLater && 'later-day',
      days === 1 && 'one-day',
      isOutside && 'outside',
    ]
      .filter(Boolean)
      .join(' '),
    style: { '--days': days },
  };
  if (!onOpen) return <span {...props} />;
  const span = spanLabel(date, end);
  return (
    <button
      type="button"
      {...props}
      onClick={() => onOpen(event)}
      title={`${event.title}, ${span}${event.time ? `, ${event.time}` : ''}`}
    >
      {!startsBefore && !isLater && <span className="cal-chip-dot" aria-hidden="true" />}
      {event.time && !startsBefore && !isLater && <span className="cal-chip-time">{event.time}</span>}
      <span className="cal-chip-title">{event.title}</span>
      <span className="sr-only">, {span}</span>
      {note && <span className="cal-bar-note">{note}</span>}
    </button>
  );
}
