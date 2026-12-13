import { eventsApi } from '../api/events.api.js';
import { useSpace } from '../context/SpaceContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import { pastEvents, upcomingEvents } from '../utils/dates.js';
import EventRow from '../features/events/EventRow.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';

export default function EventsPage() {
  const { openDialog, dataVersion } = useAppLayout();
  const { currentSpace } = useSpace();
  const { data: events, error } = useAsyncData(() => eventsApi.list(currentSpace.id), [currentSpace.id], {
    version: dataVersion,
  });

  const upcoming = upcomingEvents(events ?? []);
  const past = pastEvents(events ?? []);

  return (
    <>
      <PageHeader title="אירועים ותאריכים" action="הוספה" onAction={() => openDialog('event')} />
      <ErrorMessage error={error} />

      <div className="list list-grid">
        {upcoming.map((e) => (
          <EventRow key={e.id} event={e} onClick={() => openDialog('event', e)} />
        ))}
        {events && upcoming.length === 0 && (
          <EmptyState icon="calendar">
            עוד לא הוספתם אירועים.
            <br />
            התחילו מיום הנישואין או יום ההולדת.
          </EmptyState>
        )}
      </div>

      {past.length > 0 && (
        <>
          <h2 className="section-title">היו כבר</h2>
          <div className="list list-grid muted-list">
            {past.map((e) => (
              <EventRow key={e.id} event={e} past onClick={() => openDialog('event', e)} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
