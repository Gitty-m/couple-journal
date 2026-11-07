import { Link } from 'react-router-dom';
import { eventsApi } from '../api/events.api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSpace } from '../context/SpaceContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import { relativeDayLabel, toIsoDate, upcomingEvents } from '../utils/dates.js';
import TogetherHero from '../features/couple/TogetherHero.jsx';
import CompleteProfileCard from '../features/couple/CompleteProfileCard.jsx';
import InvitePartnerCard from '../features/couple/InvitePartnerCard.jsx';
import NextEventCard from '../features/events/NextEventCard.jsx';
import Calendar from '../features/calendar/Calendar.jsx';
import Icon from '../components/common/Icon.jsx';

const REMINDER_DAYS = 7;

const QUICK_ACTIONS = [
  { kind: 'event', icon: 'calendar', label: 'אירוע' },
  { kind: 'date', icon: 'wine', label: 'דייט' },
  { kind: 'memory', icon: 'image', label: 'חוויה' },
  { kind: 'idea', icon: 'lightbulb', label: 'רעיון' },
];

export default function HomePage() {
  const { user } = useAuth();
  const { openDialog, dataVersion } = useAppLayout();
  const { currentSpace, coupleSpace, partner, relationshipStart } = useSpace();
  const { data: events } = useAsyncData(() => eventsApi.list(currentSpace.id), [currentSpace.id, dataVersion]);

  const upcoming = upcomingEvents(events ?? []);
  const [next] = upcoming;
  const soon = upcoming.filter((e) => e.daysLeft <= REMINDER_DAYS);

  // One column on phones; on desktop the counter and next event sit beside the actions and calendar.
  return (
    <div className="home-grid">
      <section>
        {relationshipStart ? (
          <TogetherHero
            name={user.name}
            partnerName={partner?.name ?? user.partnerName}
            since={relationshipStart}
          />
        ) : (
          <CompleteProfileCard />
        )}

        {!coupleSpace && <InvitePartnerCard />}

        {soon.length > 0 && (
          <div className="banner" role="status">
            <Icon name="bell" size={18} />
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
      </section>

      <section>
        <h2 className="section-title">מה עושים?</h2>
        <div className="quick">
          {QUICK_ACTIONS.map((a) => (
            <button key={a.kind} type="button" onClick={() => openDialog(a.kind)}>
              <span className="quick-icon">
                <Icon name={a.icon} size={20} />
              </span>
              {a.label}
            </button>
          ))}
        </div>

        <div className="section-title">
          <h2>לוח שנה</h2>
          <Link to="/events">כל האירועים</Link>
        </div>
        <Calendar
          events={events ?? []}
          onOpen={(event) => openDialog('event', event)}
          onAdd={(date) => openDialog('event', { date: toIsoDate(date), type: 'other' })}
        />
      </section>
    </div>
  );
}
