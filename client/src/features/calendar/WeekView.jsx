import { addDays, formatDate, isSameDay, startOfToday, startOfWeek, toIsoDate } from '../../utils/dates.js';
import { formatHebrewDay } from '../../utils/hebrewDate.js';
import Icon from '../../components/common/Icon.jsx';
import CalendarBar from './CalendarBar.jsx';
import CalendarEventChip from './CalendarEventChip.jsx';
import { dayOfSpan, lanesOf, weekBars } from './weekBars.js';

/**
 * Seven days side by side on wide screens, stacked on phones. An event that goes on for days is one bar over all of them
 * side by side, and stacked it's in each day, which says which of its days it is: the styles show one or the other.
 */
export default function WeekView({ anchor, dayItems, dayHoliday, showHebrew, onSelect, onOpen, onAdd }) {
  const today = startOfToday();
  const start = startOfWeek(anchor);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const items = days.map(dayItems);
  const bars = weekBars(days, items);

  return (
    <div className="cal-week">
      {days.map((day, place) => (
        <section key={toIsoDate(day)} className={isSameDay(day, today) ? 'cal-week-day today' : 'cal-week-day'}>
          <button type="button" className="cal-week-head" onClick={() => onSelect(day)}>
            <span>{formatDate(day, { weekday: 'long' })}</span>
            <b>{day.getDate()}</b>
            {showHebrew && <span>{formatHebrewDay(day)}</span>}
          </button>
          <div className="cal-week-items">
            {lanesOf(bars, place).map((lane, i) =>
              lane ? (
                <span key={i} className="cal-lane">
                  <CalendarBar
                    bar={lane.bar}
                    note={dayOfSpan(lane.bar.occurrence, day)}
                    isLater={!lane.isFirst}
                    onOpen={onOpen}
                  />
                </span>
              ) : (
                <span key={i} className="cal-lane empty" aria-hidden="true" />
              ),
            )}
            {dayHoliday(day) && <span className="cal-holiday">{dayHoliday(day)}</span>}
            {items[place]
              .filter((o) => !o.end)
              .map((o) => (
                <CalendarEventChip key={o.event.id} occurrence={o} onOpen={onOpen} />
              ))}
          </div>
          <button
            type="button"
            className="cal-add"
            onClick={() => onAdd(day)}
            aria-label={`הוספת אירוע ב${formatDate(day, { weekday: 'long', day: 'numeric', month: 'long' })}`}
          >
            <Icon name="plus" size={16} />
          </button>
        </section>
      ))}
    </div>
  );
}
