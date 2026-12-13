import { addDays, formatDate, isSameDay, startOfToday, startOfWeek, toIsoDate } from '../../utils/dates.js';
import { formatHebrewDay } from '../../utils/hebrewDate.js';
import Icon from '../../components/common/Icon.jsx';
import CalendarEventChip from './CalendarEventChip.jsx';

/** Seven days side by side on wide screens, stacked on phones. */
export default function WeekView({ anchor, dayItems, dayHoliday, showHebrew, onSelect, onOpen, onAdd }) {
  const today = startOfToday();
  const start = startOfWeek(anchor);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));

  return (
    <div className="cal-week">
      {days.map((day) => (
        <section key={toIsoDate(day)} className={isSameDay(day, today) ? 'cal-week-day today' : 'cal-week-day'}>
          <button type="button" className="cal-week-head" onClick={() => onSelect(day)}>
            <span>{formatDate(day, { weekday: 'long' })}</span>
            <b>{day.getDate()}</b>
            {showHebrew && <span>{formatHebrewDay(day)}</span>}
          </button>
          <div className="cal-week-items">
            {dayHoliday(day) && <span className="cal-holiday">{dayHoliday(day)}</span>}
            {dayItems(day).map((o) => (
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
