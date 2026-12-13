import { Link } from 'react-router-dom';
import { eventsApi } from '../../api/events.api.js';
import { photosApi } from '../../api/photos.api.js';
import { getEventType, toneOf } from '../../constants/eventTypes.js';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useAppLayout } from '../../hooks/useAppLayout.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import { closeMilestone } from '../../utils/milestones.js';
import { agoLabel, eventToRecap, memoryOfTheDay } from '../../utils/onThisDay.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import Icon from '../../components/common/Icon.jsx';
import NextMilestone from '../couple/NextMilestone.jsx';

/**
 * One slim row on the home page, with the first of these that there is: "איך היה?" about a date that has just passed,
 * a memory from this day in the past, or in the couple's journal a milestone that is close. Nothing on other days.
 */
export default function TodayStrip({ events, memories }) {
  const { isShared, relationshipStart } = useSpace();
  if (!events || !memories) return null; // Until both are here, what comes first isn't known
  const event = eventToRecap(events, memories);
  if (event) return <EventRecap key={event.id} event={event} />;
  const found = memoryOfTheDay(memories);
  if (found) return <MemoryOfTheDay {...found} />;
  const milestone = isShared && relationshipStart && closeMilestone(relationshipStart);
  if (!milestone) return null;
  return (
    <Link to="/couple" className="row today-strip">
      <NextMilestone milestone={milestone} />
    </Link>
  );
}

function EventRecap({ event }) {
  const { openDialog, refreshData } = useAppLayout();
  const { isPrivate, isSharedItem } = useSpace();
  const dismiss = useSubmit(async () => {
    await eventsApi.dismissRecap(event);
    refreshData();
  });

  const write = () =>
    openDialog('memory', {
      title: event.title,
      date: event.date,
      eventId: event.id,
      shareWithCouple: isPrivate && isSharedItem(event), // What was both of ours: suggested, and can be unchecked
    });

  return (
    <div className="row today-strip">
      <span className={`badge ${toneOf(event.type)}`} aria-hidden="true">
        <Icon name={getEventType(event.type).icon} size={26} />
      </span>
      <span className="body">
        <span className="sub">איך היה?</span>
        <span className="title">{event.title}</span>
        <ErrorMessage error={dismiss.error} />
      </span>
      <button type="button" className="btn small" onClick={write}>
        לתעד<span className="sr-only"> את {event.title}</span>
      </button>
      <button type="button" className="icon-btn" aria-label="לא הפעם" disabled={dismiss.pending} onClick={dismiss.run}>
        <Icon name="x" size={18} />
      </button>
    </div>
  );
}

function MemoryOfTheDay({ memory, ago }) {
  return (
    <Link to={`/memories/${memory.id}`} className="row today-strip">
      <MemoryPicture memory={memory} />
      <span className="body">
        <span className="sub">{agoLabel(ago)}</span>
        <span className="title">{memory.title}</span>
      </span>
      <Icon name="chevron-left" size={18} className="chevron" />
    </Link>
  );
}

function MemoryPicture({ memory }) {
  const [cover] = memory.photos ?? [];
  if (cover) return <img className="today-strip-picture" src={photosApi.fileUrl(cover, 'thumb')} alt="" />;
  return (
    <span className="badge" aria-hidden="true">
      {memory.mood || <Icon name="heart" size={26} />}
    </span>
  );
}
