import { WEEKDAY_LETTERS } from '../../constants/calendar.js';
import { toneOf } from '../../constants/eventTypes.js';
import { useElementWidth } from '../../hooks/useElementWidth.js';
import { formatDate, isSameDay, monthGridDays, startOfToday, toIsoDate } from '../../utils/dates.js';
import { countLabel } from '../../utils/text.js';
import CalendarEventChip from './CalendarEventChip.jsx';

const MAX_CHIPS = 3;
/** Narrower than this there's no room for names. The same width as the calendar's container queries in global.css. */
const NAMES_FROM_PX = 480;

function eventsLabel(day, count) {
  return count ? `${formatDate(day)}, ${countLabel(count, 'אירוע אחד', 'אירועים')}` : formatDate(day);
}

/**
 * A month grid. Tapping a day selects it (its agenda shows below the grid). On wide screens
 * events show by name and open directly; on phones they're colored dots, too small to press: the day is the button.
 */
export default function MonthView({ anchor, dayItems, onSelect, onOpen }) {
  const [ref, width] = useElementWidth();
  const compact = width < NAMES_FROM_PX;
  const today = startOfToday();
  const days = monthGridDays(anchor.getFullYear(), anchor.getMonth());

  return (
    <div className="cal-month" ref={ref}>
      <div className="cal-weekdays" aria-hidden="true">
        {WEEKDAY_LETTERS.map((letter) => (
          <span key={letter}>{letter}</span>
        ))}
      </div>
      <div className="cal-grid">
        {days.map((day) => {
          const items = dayItems(day);
          const selected = isSameDay(day, anchor);
          const className = [
            'cal-cell',
            day.getMonth() !== anchor.getMonth() && 'outside',
            isSameDay(day, today) && 'today',
            selected && 'selected',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <div key={toIsoDate(day)} className={className}>
              <button
                type="button"
                className="cal-day"
                aria-pressed={selected}
                aria-label={eventsLabel(day, items.length)}
                onClick={() => onSelect(day)}
              >
                <span className="cal-num">{day.getDate()}</span>
              </button>
              <div className={compact ? 'cal-dots' : 'cal-chips'} aria-hidden={compact || undefined}>
                {items
                  .slice(0, MAX_CHIPS)
                  .map((o) =>
                    compact ? (
                      <span key={o.event.id} className={`cal-chip-dot ${toneOf(o.event.type)}`} />
                    ) : (
                      <CalendarEventChip key={o.event.id} occurrence={o} onOpen={onOpen} />
                    ),
                  )}
                {items.length > MAX_CHIPS && <span className="cal-more">+{items.length - MAX_CHIPS}</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
