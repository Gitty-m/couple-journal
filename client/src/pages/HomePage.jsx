import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { eventsApi } from '../api/events.api.js';
import { memoriesApi } from '../api/memories.api.js';
import { useSpace } from '../context/SpaceContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import { formatDate, isHourPassed, timeSince, toIsoDate, upcomingEvents, upcomingLabel } from '../utils/dates.js';
import { spaceTitle } from '../components/layout/navigation.js';
import CompleteProfileCard from '../features/couple/CompleteProfileCard.jsx';
import InvitePartnerCard from '../features/couple/InvitePartnerCard.jsx';
import EarlierMineNotice from '../features/couple/EarlierMineNotice.jsx';
import LeavingNotice from '../features/couple/LeavingNotice.jsx';
import DraftPrompt from '../features/memories/DraftPrompt.jsx';
import MemoryMosaic from '../features/mosaic/MemoryMosaic.jsx';
import PartnerNews from '../features/news/PartnerNews.jsx';
import QuestionOfTheDay from '../features/questions/QuestionOfTheDay.jsx';
import FirstSteps from '../features/home/FirstSteps.jsx';
import Settling from '../features/home/Settling.jsx';
import TodayStrip from '../features/home/TodayStrip.jsx';
import Calendar from '../features/calendar/Calendar.jsx';
import Chat from '../features/chat/Chat.jsx';
import LoadStatus from '../components/common/LoadStatus.jsx';
import Icon from '../components/common/Icon.jsx';

const REMINDER_DAYS = 7;
/** The longest the page waits for its parts before it shows what it has: a slow one then comes in later. */
const SETTLE_MS = 1500;

/** True for the first SETTLE_MS of the page. */
function useFirstMoment() {
  const [isFirst, setIsFirst] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setIsFirst(false), SETTLE_MS);
    return () => clearTimeout(timer);
  }, []);
  return isFirst;
}

/** "מחר ב־18:00", or without an hour as on any row. */
const soonLabel = (event) =>
  event.time && !event.ongoing ? `${upcomingLabel(event).replace('!', '')} ב־${event.time}` : upcomingLabel(event);

/**
 * Our space, where the app opens: private couple content only. Its name with a beating heart, all our memories at a
 * glance, the chat that sets and finds things in the journal, and our calendar, which is the main part of the page. The community has screens of its own.
 */
export default function HomePage() {
  const { openDialog, dataVersion } = useAppLayout();
  const { currentSpace, coupleSpace, isPrivate, relationshipStart } = useSpace();
  const loadedEvents = useAsyncData(() => eventsApi.list(currentSpace.id), [currentSpace.id], { version: dataVersion });
  const loadedMemories = useAsyncData(() => memoriesApi.list(currentSpace.id), [currentSpace.id], {
    version: dataVersion,
  });
  const events = loadedEvents.data;
  const memories = loadedMemories.data;
  const allLoaded = !loadedEvents.error && !loadedMemories.error;

  const soon = upcomingEvents(events ?? []).filter((e) => e.daysLeft <= REMINDER_DAYS && !isHourPassed(e));
  const daysTogether = relationshipStart && timeSince(relationshipStart).totalDays;
  const isFirstMoment = useFirstMoment();

  return (
    <>
      <div className="page-header space-head">
        {/* Each part below comes in at its own time. Until all of them did (or SETTLE_MS passed) none is shown, so the
            calendar and its buttons appear where they stay (styles/home.css). Only the look of loading changes. */}
        {isFirstMoment && <span data-home-wait hidden />}
        <Settling of={loadedEvents} />
        <Settling of={loadedMemories} />
        <div>
          <h1>
            {spaceTitle(isPrivate)}
            {/* A calm heart that swells and settles without a pause (still when motion is reduced) */}
            {!isPrivate && (
              <span className="heartbeat" aria-hidden="true">
                <Icon name="heart" size={34} filled />
              </span>
            )}
          </h1>
          {!isPrivate && relationshipStart && (
            <p className="space-since">
              <b className="big-number">{daysTogether.toLocaleString('he-IL')}</b>
              <span>ימים ביחד, מאז {formatDate(relationshipStart)}</span>
            </p>
          )}
        </div>
        <button type="button" className="btn small ghost page-action" onClick={() => openDialog('memory')}>
          <Icon name="plus" size={16} />
          חוויה
        </button>
      </div>

      <LeavingNotice />
      <EarlierMineNotice />
      {/* Side by side on a computer: today's question, and what the partner added */}
      <div className="home-pair">
        <QuestionOfTheDay />
        <PartnerNews />
      </div>
      <LoadStatus of={loadedMemories} title="החוויות לא נטענו" shape={null} />
      {memories?.length === 0 && <FirstSteps />}
      {!loadedMemories.error && memories?.length !== 0 && <MemoryMosaic memories={memories} />}

      <DraftPrompt />
      {!relationshipStart && <CompleteProfileCard />}
      {!coupleSpace && memories?.length > 0 && <InvitePartnerCard />}
      <TodayStrip events={events} memories={memories} />
      {/* It answers from both, so without one of them it would say things that aren't so */}
      {allLoaded && (
        <Chat
          key={currentSpace.id}
          events={events}
          memories={memories}
          isRefreshing={loadedEvents.loading || loadedMemories.loading}
        />
      )}

      <section className="calendar-block">
        <div className="section-title">
          <h2>{isPrivate ? 'לוח השנה שלי' : 'לוח השנה שלנו'}</h2>
          <span className="section-links">
            <button type="button" className="link-btn" onClick={() => openDialog('event')}>
              + אירוע
            </button>
            <Link to="/events">כל האירועים</Link>
          </span>
        </div>

        {soon.length > 0 && (
          <p className="calendar-soon" role="status">
            {soon.map((e, i) => (
              <span key={e.id}>
                {i > 0 && ' · '}
                <b>{e.title}</b> {soonLabel(e)}
              </span>
            ))}
          </p>
        )}

        <LoadStatus of={loadedEvents} title="האירועים לא נטענו" shape={null} />
        {!loadedEvents.error && (
          <Calendar
            events={events}
            onOpen={(event) => openDialog('event', event)}
            onAdd={(date) => openDialog('event', { date: toIsoDate(date), type: 'other' })}
          />
        )}
      </section>
    </>
  );
}
