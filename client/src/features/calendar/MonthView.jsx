import { WEEKDAY_LETTERS } from '../../constants/calendar.js';
import { useElementWidth } from '../../hooks/useElementWidth.js';
import { isSameDay, monthGridDays, startOfToday, toIsoDate } from '../../utils/dates.js';
import MonthDay from './MonthDay.jsx';
import { lanesOf, weekBars } from './weekBars.js';

/** Narrower than this there's no room for names. The same width as the calendar's container queries in styles/calendar.css. */
const NAMES_FROM_PX = 480;

/**
 * A month grid. Tapping a day selects it (its agenda shows below the grid). On wide screens
 * events show by name and open directly; on phones they're colored dots, too small to press: the day is the button.
 * An event that goes on for days is a bar over all of them, and on phones a thin one with no name.
 * A holiday is its name there, and a thin line on phones (the agenda names it).
 */
export default function MonthView({ anchor, dayItems, dayHoliday, showHebrew, onSelect, onOpen }) {
  const [ref, width] = useElementWidth();
  const compact = width < NAMES_FROM_PX;
  const today = startOfToday();
  const days = monthGridDays(anchor.getFullYear(), anchor.getMonth());
  const weeks = Array.from({ length: days.length / 7 }, (_, i) => days.slice(7 * i, 7 * (i + 1)));

  return (
    <div className="cal-month" ref={ref}>
      <div className="cal-weekdays" aria-hidden="true">
        {WEEKDAY_LETTERS.map((letter) => (
          <span key={letter}>{letter}</span>
        ))}
      </div>
      <div className="cal-grid">
        {weeks.flatMap((week) => {
          const items = week.map(dayItems);
          const bars = weekBars(week, items);
          const isOutside = (lane) => {
            const { first, days } = lane?.bar ?? { first: 0, days: 0 };
            return week.slice(first, first + days).every((day) => day.getMonth() !== anchor.getMonth());
          };
          return week.map((day, place) => {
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
              <MonthDay
                key={toIsoDate(day)}
                {...{ day, className, selected, compact, showHebrew, isOutside, onSelect, onOpen }}
                items={items[place]}
                lanes={lanesOf(bars, place)}
                holiday={dayHoliday(day)}
              />
            );
          });
        })}
      </div>
    </div>
  );
}
