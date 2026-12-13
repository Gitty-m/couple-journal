import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useHebrewCalendar } from '../../context/HebrewCalendarContext.jsx';
import { groupByDay, occurrencesBetween, parseIsoDate, startOfToday, toIsoDate } from '../../utils/dates.js';
import { holidayOn } from '../../utils/holidays.js';
import { CALENDAR_VIEWS, DEFAULT_VIEW } from './calendarViews.js';
import CalendarToolbar from './CalendarToolbar.jsx';
import DayAgenda from './DayAgenda.jsx';
import MonthView from './MonthView.jsx';
import WeekView from './WeekView.jsx';
import YearView from './YearView.jsx';

function readDate(value) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') && parseIsoDate(value);
  return date && !Number.isNaN(date.getTime()) ? date : startOfToday();
}

/**
 * The events on a calendar, by day, week, month or year. The view and date live in the URL
 * (?view=month&date=2026-10-25), so refresh and back keep the user's place.
 * Its layout follows the width it's given (container queries), not the screen's.
 */
export default function Calendar({ events, onOpen, onAdd }) {
  const { showHebrew } = useHebrewCalendar();
  const [params, setParams] = useSearchParams();
  const view = CALENDAR_VIEWS[params.get('view')] ? params.get('view') : DEFAULT_VIEW;
  const anchor = readDate(params.get('date'));
  const config = CALENDAR_VIEWS[view];

  const show = (nextView, date) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set('view', nextView);
        next.set('date', toIsoDate(date));
        return next;
      },
      { replace: true },
    );

  const [start, end] = config.range(anchor);
  const byDay = useMemo(
    () => groupByDay(occurrencesBetween(events, start, end)),
    // Dates are rebuilt every render; their values are what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [events, start.getTime(), end.getTime()],
  );
  const dayItems = (date) => byDay.get(toIsoDate(date)) ?? [];
  const dayHoliday = (date) => (showHebrew ? holidayOn(date) : null);
  const viewProps = { anchor, dayItems, dayHoliday, showHebrew, onOpen, onAdd };
  const agenda = (
    <DayAgenda
      date={anchor}
      occurrences={dayItems(anchor)}
      holiday={dayHoliday(anchor)}
      showHebrew={showHebrew}
      onOpen={onOpen}
      onAdd={onAdd}
    />
  );

  return (
    <div className="calendar">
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
