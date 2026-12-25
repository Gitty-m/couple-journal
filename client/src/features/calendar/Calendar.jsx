import { useMemo } from 'react';
import { useHebrewCalendar } from '../../context/HebrewCalendarContext.jsx';
import { groupByDay, occurrencesBetween, startOfToday, toIsoDate } from '../../utils/dates.js';
import { holidayOn } from '../../utils/holidays.js';
import { CALENDAR_VIEWS } from './calendarViews.js';
import CalendarToolbar from './CalendarToolbar.jsx';
import DayAgenda from './DayAgenda.jsx';
import MonthView from './MonthView.jsx';
import { useCalendarPlace } from './useCalendarPlace.js';
import WeekView from './WeekView.jsx';
import YearView from './YearView.jsx';

/**
 * The events on a calendar, by day, week, month or year. `events` is null while loading.
 * Its layout follows the width it's given (container queries), not the screen's.
 */
export default function Calendar({ events, onOpen, onAdd }) {
  const { showHebrew } = useHebrewCalendar();
  const { view, anchor, show } = useCalendarPlace();
  const config = CALENDAR_VIEWS[view];

  const [start, end] = config.range(anchor);
  const byDay = useMemo(
    () => groupByDay(occurrencesBetween(events ?? [], start, end), start, end),
    // Dates are rebuilt every render; their values are what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [events, start.getTime(), end.getTime()],
  );
  const dayItems = (date) => byDay.get(toIsoDate(date)) ?? [];
  const dayHoliday = (date) => (showHebrew ? holidayOn(date) : null);
  const viewProps = { anchor, dayItems, dayHoliday, showHebrew, onOpen, onAdd };
  const agenda = (
    <DayAgenda
      loading={!events}
      date={anchor}
      occurrences={dayItems(anchor)}
      holiday={dayHoliday(anchor)}
      showHebrew={showHebrew}
      onOpen={onOpen}
      onAdd={onAdd}
    />
  );

  return (
    <div className="calendar" aria-busy={!events}>
      <CalendarToolbar
        view={view}
        title={config.title(anchor)}
        hebrewTitle={showHebrew && config.hebrewTitle?.(anchor)}
        onView={(nextView) => show(nextView, anchor)}
        onStep={(direction) => show(view, config.step(anchor, direction))}
        onToday={() => show(view, startOfToday())}
      />
      {view === 'month' && (
        <>
          <MonthView {...viewProps} onSelect={(day) => show('month', day)} />
          {agenda}
        </>
      )}
      {view === 'week' && <WeekView {...viewProps} onSelect={(day) => show('day', day)} />}
      {view === 'day' && agenda}
      {view === 'year' && (
        <YearView {...viewProps} onPickMonth={(month) => show('month', month)} onPickDay={(day) => show('day', day)} />
      )}
    </div>
  );
}
