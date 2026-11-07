import { WEEKDAY_LETTERS } from '../../constants/calendar.js';
import { formatDate, isSameDay, monthGridDays, startOfToday, toIsoDate } from '../../utils/dates.js';
import CalendarEventChip from './CalendarEventChip.jsx';

const MAX_CHIPS = 3;

function eventsLabel(day, count) {
  return count ? `${formatDate(day)}, ${count} אירועים` : formatDate(day);
}

/**
 * A month grid. Tapping a day selects it (its agenda shows below the grid). On wide screens
 * events show by name and open directly; on phones they show as colored dots.
 */
export default function MonthView({ anchor, dayItems, onSelect, onOpen }) {
  const today = startOfToday();
  const days = monthGridDays(anchor.getFullYear(), anchor.getMonth());

  return (
    <div className="cal-month">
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
              <div className="cal-chips">
                {items.slice(0, MAX_CHIPS).map((o) => (
                  <CalendarEventChip key={o.event.id} occurrence={o} onOpen={onOpen} />
                ))}
                {items.length > MAX_CHIPS && <span className="cal-more">+{items.length - MAX_CHIPS}</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
