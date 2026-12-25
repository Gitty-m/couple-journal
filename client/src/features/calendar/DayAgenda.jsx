import { formatDate } from '../../utils/dates.js';
import { formatHebrew } from '../../utils/hebrewDate.js';
import EmptyState from '../../components/common/EmptyState.jsx';
import CalendarEventRow from './CalendarEventRow.jsx';

/** Everything happening on one day, with a shortcut to add an event on it. */
export default function DayAgenda({ date, loading, occurrences, holiday, showHebrew, onOpen, onAdd }) {
  return (
    <section className="cal-agenda">
      <div className="section-title">
        <h2>
          {formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}
          {showHebrew && <span className="cal-hebrew">{formatHebrew(date)}</span>}
          {holiday && <span className="cal-holiday">{holiday}</span>}
        </h2>
        <button type="button" className="link-btn" onClick={() => onAdd(date)}>
          + אירוע ביום הזה
        </button>
      </div>
      <div className="list">
        {occurrences.map((o) => (
          <CalendarEventRow key={o.event.id} occurrence={o} day={date} onOpen={onOpen} />
        ))}
        {!loading && occurrences.length === 0 && <EmptyState>אין אירועים ביום הזה</EmptyState>}
      </div>
    </section>
  );
}
