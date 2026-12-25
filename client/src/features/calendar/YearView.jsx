import { WEEKDAY_LETTERS } from '../../constants/calendar.js';
import { countLabel } from '../../utils/text.js';
import { formatDate, isSameDay, monthGridDays, startOfToday, toIsoDate } from '../../utils/dates.js';

/** Twelve small months. Days with events are highlighted; tap a month or a day to open it. */
export default function YearView({ anchor, dayItems, onPickMonth, onPickDay }) {
  const today = startOfToday();
  const year = anchor.getFullYear();

  return (
    <div className="cal-year">
      {Array.from({ length: 12 }, (_, month) => {
        const first = new Date(year, month, 1);
        return (
          <section key={month} className="mini-month">
            <button type="button" className="mini-title" onClick={() => onPickMonth(first)}>
              {formatDate(first, { month: 'long' })}
            </button>
            <div className="mini-grid">
              {WEEKDAY_LETTERS.map((letter) => (
                <span key={letter} className="mini-weekday" aria-hidden="true">
                  {letter}
                </span>
              ))}
              {monthGridDays(year, month).map((day) => {
                const key = toIsoDate(day);
                if (day.getMonth() !== month) return <span key={key} />;
                const items = dayItems(day);
                const className = ['mini-day', items.length > 0 && 'has-events', isSameDay(day, today) && 'today']
                  .filter(Boolean)
                  .join(' ');
                return (
                  <button
                    key={key}
                    type="button"
                    className={className}
                    title={items.map((o) => o.event.title).join(', ') || undefined}
                    aria-label={[formatDate(day), items.length > 0 && countLabel(items.length, 'אירוע אחד', 'אירועים')]
                      .filter(Boolean)
                      .join(', ')}
                    onClick={() => onPickDay(day)}
                  >
                    {day.getDate()}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
