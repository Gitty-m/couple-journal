import { Link } from 'react-router-dom';
import { eventsApi } from '../api/events.api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import { relativeDayLabel, upcomingEvents } from '../utils/dates.js';
import TogetherHero from '../features/couple/TogetherHero.jsx';
import CompleteProfileCard from '../features/couple/CompleteProfileCard.jsx';
import NextEventCard from '../features/events/NextEventCard.jsx';
import EventRow from '../features/events/EventRow.jsx';
import EmptyState from '../components/common/EmptyState.jsx';

const REMINDER_DAYS = 7;

const QUICK_ACTIONS = [
  { kind: 'event', emoji: '📅', label: 'אירוע' },
  { kind: 'date', emoji: '🍷', label: 'דייט' },
  { kind: 'memory', emoji: '📸', label: 'חוויה' },
  { kind: 'idea', emoji: '💡', label: 'רעיון' },
];

export default function HomePage() {
  const { user } = useAuth();
  const { openDialog, dataVersion } = useAppLayout();
  const { data: events } = useAsyncData(() => eventsApi.list(), [dataVersion]);

  const upcoming = upcomingEvents(events ?? []);
  const [next, ...later] = upcoming;
  const soon = upcoming.filter((e) => e.daysLeft <= REMINDER_DAYS);

  return (
    <>
      {user.relationshipStart ? (
        <TogetherHero name={user.name} partnerName={user.partnerName} since={user.relationshipStart} />
      ) : (
        <CompleteProfileCard />
      )}

      {soon.length > 0 && (
        <div className="banner" role="status">
          <span aria-hidden="true">🔔</span>
          <div>
            {soon.map((e, i) => (
              <span key={e.id}>
                {i > 0 && ' · '}
                <b>{e.title}</b> {relativeDayLabel(e.daysLeft)}
              </span>
            ))}
          </div>
        </div>
      )}

      {events && <NextEventCard event={next} onAdd={() => openDialog('event')} />}

      <h2 className="section-title">מה עושים?</h2>
      <div className="quick">
        {QUICK_ACTIONS.map((a) => (
          <button key={a.kind} type="button" onClick={() => openDialog(a.kind)}>
            <span className="em" aria-hidden="true">{a.emoji}</span>
            {a.label}
          </button>
        ))}
      </div>

      <div className="section-title">
        <h2>בקרוב</h2>
        <Link to="/events">הכל</Link>
      </div>
      <div className="list">
        {later.slice(0, 3).map((e) => (
          <EventRow key={e.id} event={e} onClick={() => openDialog('event', e)} />
        ))}
        {events && later.length === 0 && <EmptyState>אין עוד אירועים בקרוב</EmptyState>}
      </div>
    </>
  );
}
