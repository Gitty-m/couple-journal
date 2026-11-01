import { CALENDAR_VIEWS } from './calendarViews.js';

/** View picker (day / week / month / year) and previous / today / next. */
export default function CalendarToolbar({ view, title, onView, onStep, onToday }) {
  return (
    <div className="cal-toolbar">
      <div className="tabs cal-views" role="tablist" aria-label="תצוגת לוח השנה">
        {Object.entries(CALENDAR_VIEWS).map(([key, config]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={key === view}
            className={key === view ? 'on' : undefined}
            onClick={() => onView(key)}
          >
            {config.label}
          </button>
        ))}
      </div>
      <div className="cal-nav">
        <button type="button" className="icon-btn" onClick={() => onStep(-1)} aria-label="הקודם">
          ›
        </button>
        <h2 className="cal-title" aria-live="polite">
          {title}
        </h2>
        <button type="button" className="icon-btn" onClick={() => onStep(1)} aria-label="הבא">
          ‹
        </button>
        <button type="button" className="btn ghost cal-today" onClick={onToday}>
          היום
        </button>
      </div>
    </div>
  );
}
