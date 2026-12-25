import { toneOf } from '../../constants/eventTypes.js';
import { formatDate } from '../../utils/dates.js';
import { formatHebrew, hebrewNumeral, toHebrew } from '../../utils/hebrewDate.js';
import { countLabel } from '../../utils/text.js';
import CalendarBar from './CalendarBar.jsx';
import CalendarEventChip from './CalendarEventChip.jsx';

/** How many events a day of the month shows, bars and all. The rest are a number. */
const MAX_SHOWN = 3;

/** "8 בדצמבר 2026, כ״ח בכסלו תשפ״ז, חנוכה, 2 אירועים" */
function dayLabel(day, { count, holiday, showHebrew }) {
  const parts = [
    formatDate(day),
    showHebrew && formatHebrew(day),
    holiday,
    count > 0 && countLabel(count, 'אירוע אחד', 'אירועים'),
  ];
  return parts.filter(Boolean).join(', ');
}

/** The line of a bar in one day: the bar itself on its first day, and room for it on the others. */
function Lane({ lane, compact, isOutside, onOpen }) {
  if (!lane?.isFirst) return <span className="cal-lane" aria-hidden="true" />;
  return (
    <span className="cal-lane" aria-hidden={compact || undefined}>
      <CalendarBar bar={lane.bar} isOutside={isOutside} onOpen={compact ? undefined : onOpen} />
    </span>
  );
}

/**
 * A day in the month grid. The whole cell is a button that selects it, and over it are its number and its events: those
 * that go on for days as bars (`lanes`, from lanesOf; `isOutside(lane)`: only in days of another month), and the others by name, or as dots in a `compact` month.
 */
export default function MonthDay({
  day,
  items,
  lanes,
  holiday,
  showHebrew,
  compact,
  className,
  selected,
  isOutside,
  ...actions
}) {
  const { onSelect, onOpen } = actions;
  const shownLanes = lanes.slice(0, MAX_SHOWN);
  const single = items.filter((o) => !o.end).slice(0, MAX_SHOWN - shownLanes.length);
  const hidden = items.length - single.length - shownLanes.filter(Boolean).length;

  return (
    <div className={className}>
      <button
        type="button"
        className="cal-day"
        aria-pressed={selected}
        aria-label={dayLabel(day, { count: items.length, holiday, showHebrew })}
        onClick={() => onSelect(day)}
      >
        <span className="cal-num">{day.getDate()}</span>
      </button>
      {/* Both are said in the button's name */}
      {showHebrew && (
        <span className="cal-hebrew-num" aria-hidden="true">
          {hebrewNumeral(toHebrew(day).day)}
        </span>
      )}
      {/* Right under the number, on the same height in every day of the week */}
      {shownLanes.map((lane, i) => (
        <Lane key={i} lane={lane} compact={compact} isOutside={isOutside(lane)} onOpen={onOpen} />
      ))}
      {holiday && (
        <span className={compact ? 'cal-holiday-line' : 'cal-holiday'} aria-hidden="true">
          {!compact && holiday}
        </span>
      )}
      <div className={compact ? 'cal-dots' : 'cal-chips'} aria-hidden={compact || undefined}>
        {single.map((o) =>
          compact ? (
            <span key={o.event.id} className={`cal-chip-dot ${toneOf(o.event.type)}`} />
          ) : (
            <CalendarEventChip key={o.event.id} occurrence={o} onOpen={onOpen} />
          ),
        )}
        {hidden > 0 && <span className="cal-more">+{hidden}</span>}
      </div>
    </div>
  );
}
