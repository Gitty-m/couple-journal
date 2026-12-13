import Icon from '../../components/common/Icon.jsx';
import Tabs from '../../components/common/Tabs.jsx';
import { CALENDAR_VIEWS } from './calendarViews.js';

const VIEW_OPTIONS = Object.entries(CALENDAR_VIEWS).map(([value, { label }]) => ({ value, label }));

/** View picker (day / week / month / year) and previous / today / next (RTL: next is on the left). */
export default function CalendarToolbar({ view, title, hebrewTitle, onView, onStep, onToday }) {
  return (
    <div className="cal-toolbar">
      <Tabs options={VIEW_OPTIONS} value={view} onChange={onView} label="תצוגת לוח השנה" className="cal-views" />
      <div className="cal-nav">
        <button type="button" className="icon-btn" onClick={() => onStep(-1)} aria-label="הקודם">
          <Icon name="chevron-right" size={20} />
        </button>
        <h2 className="cal-title" aria-live="polite">
          {title}
          {hebrewTitle && <span className="cal-hebrew">{hebrewTitle}</span>}
        </h2>
        <button type="button" className="icon-btn" onClick={() => onStep(1)} aria-label="הבא">
          <Icon name="chevron-left" size={20} />
        </button>
        <button type="button" className="btn small ghost cal-today" onClick={onToday}>
          היום
        </button>
      </div>
    </div>
  );
}
