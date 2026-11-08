import { Link } from 'react-router-dom';
import { eventsApi } from '../api/events.api.js';
import { memoriesApi } from '../api/memories.api.js';
import { photosApi } from '../api/photos.api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSpace } from '../context/SpaceContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import { formatDate, relativeDayLabel, toIsoDate, upcomingEvents } from '../utils/dates.js';
import TogetherHero from '../features/couple/TogetherHero.jsx';
import CompleteProfileCard from '../features/couple/CompleteProfileCard.jsx';
import InvitePartnerCard from '../features/couple/InvitePartnerCard.jsx';
import NextEventCard from '../features/events/NextEventCard.jsx';
import Calendar from '../features/calendar/Calendar.jsx';
import Icon from '../components/common/Icon.jsx';

const REMINDER_DAYS = 7;
const RECENT_MOMENTS = 6;

const QUICK_ACTIONS = [
  { kind: 'event', icon: 'calendar', label: 'אירוע', tone: 'g-amber' },
  { kind: 'date', icon: 'wine', label: 'דייט', tone: 'g-rose' },
  { kind: 'memory', icon: 'image', label: 'חוויה', tone: 'g-violet' },
  { kind: 'idea', icon: 'lightbulb', label: 'רעיון', tone: 'g-mint' },
];

/** "בוקר טוב" … "לילה טוב", by the hour. */
function greetingFor(hour) {
  if (hour >= 5 && hour < 12) return 'בוקר טוב';
  if (hour >= 12 && hour < 17) return 'צהריים טובים';
  if (hour >= 17 && hour < 22) return 'ערב טוב';
  return 'לילה טוב';
}

export default function HomePage() {
  const { user } = useAuth();
  const { openDialog, dataVersion } = useAppLayout();
  const { currentSpace, coupleSpace, partner, relationshipStart } = useSpace();
  const { data: events } = useAsyncData(() => eventsApi.list(currentSpace.id), [currentSpace.id, dataVersion]);
  const { data: memories } = useAsyncData(() => memoriesApi.list(currentSpace.id), [currentSpace.id, dataVersion]);

  const upcoming = upcomingEvents(events ?? []);
  const [next] = upcoming;
  const soon = upcoming.filter((e) => e.daysLeft <= REMINDER_DAYS);

  // Memories come newest first, each with its photos: the counter sits on the latest photo.
  const latestPhoto = memories?.find((m) => m.photos?.length)?.photos[0];
  // The numbers show once there's something to count.
  const hasContent = events && memories && events.length + memories.length > 0;
  const stats = hasContent
    ? [
        { icon: 'image', tone: 'g-rose', value: memories.length, label: 'חוויות' },
        { icon: 'camera', tone: 'g-violet', value: memories.reduce((n, m) => n + (m.photos?.length ?? 0), 0), label: 'תמונות' },
        { icon: 'calendar', tone: 'g-amber', value: events.length, label: 'אירועים' },
      ]
    : null;

  const now = new Date();

  // Today's page, like a journal's: the date and a greeting. Then one column on phones; on desktop the counter,
  // the next event and the recent moments sit beside the actions and calendar.
  return (
    <>
      <header className="home-greeting">
        <p className="eyebrow">{formatDate(now, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1>
          {greetingFor(now.getHours())}
          {user.name && `, ${user.name}`}
        </h1>
      </header>
      <div className="home-grid">
        <section>
          {relationshipStart ? (
            <TogetherHero
              name={user.name}
              partnerName={partner?.name ?? user.partnerName}
              since={relationshipStart}
              photo={latestPhoto && photosApi.fileUrl(latestPhoto)}
            />
          ) : (
            <CompleteProfileCard />
          )}

          {stats && (
            <ul className="stats" aria-label="במספרים">
              {stats.map((s) => (
                <li key={s.label} className="stat">
                  <span className={`stat-icon ${s.tone}`}>
                    <Icon name={s.icon} size={17} />
                  </span>
                  <b>{s.value.toLocaleString('he-IL')}</b>
                  <span>{s.label}</span>
                </li>
              ))}
            </ul>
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

          {memories?.length > 0 && (
            <>
              <div className="section-title">
                <h2>רגעים אחרונים</h2>
                <Link to="/memories">לכל החוויות</Link>
              </div>
              <div className="moments-strip">
                {memories.slice(0, RECENT_MOMENTS).map((m) => {
                  const cover = m.photos?.[0];
                  return (
                    <button key={m.id} type="button" className="moment-card" onClick={() => openDialog('memory', m)}>
                      {cover ? (
                        <img src={photosApi.fileUrl(cover)} alt="" loading="lazy" decoding="async" />
                      ) : (
                        <span className="moment-mood">{m.mood || <Icon name="sparkles" size={34} />}</span>
                      )}
                      <span className="moment-info">
                        <b>{m.title}</b>
                        <small>{formatDate(m.date)}</small>
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </section>

        <section>
          <h2 className="section-title">מה עושים?</h2>
          <div className="quick">
            {QUICK_ACTIONS.map((a) => (
              <button key={a.kind} type="button" onClick={() => openDialog(a.kind)}>
                <span className={`quick-icon ${a.tone}`}>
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
    </>
  );
}
