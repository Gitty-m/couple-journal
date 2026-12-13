import { useEffect, useState } from 'react';
import { notificationsApi } from '../api/notifications.api.js';
import { tagsApi } from '../api/tags.api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocial } from '../context/SocialContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import NotificationItem from '../features/social/NotificationItem.jsx';
import TagRequestCard from '../features/social/TagRequestCard.jsx';

/** Tag requests waiting for approval, then everything that happened (marked read on opening). */
export default function NotificationsPage() {
  const social = useSocial();
  const { features } = useAuth();
  const showToast = useToast();
  const [requests, setRequests] = useState(null);
  const [page, setPage] = useState({ items: null, nextBefore: null });
  const [error, setError] = useState(null);
  const { spaceId, setUnread } = social;

  useEffect(() => {
    let active = true;
    Promise.all([features.tags ? tagsApi.requests(spaceId) : [], notificationsApi.list(spaceId)]).then(
      ([tagRequests, notifications]) => {
        if (!active) return;
        setRequests(tagRequests);
        setPage(notifications);
        notificationsApi.markRead(spaceId).then(
          () => setUnread(0),
          () => {},
        );
      },
      (err) => active && setError(err),
    );
    return () => {
      active = false;
    };
  }, [spaceId, setUnread, features.tags]);

  const loadMore = async () => {
    const more = await notificationsApi.list(spaceId, page.nextBefore);
    setPage((p) => ({ items: [...p.items, ...more.items], nextBefore: more.nextBefore }));
  };

  const onAnswered = (tagId, approved) => {
    setRequests((list) => list.filter((r) => r.id !== tagId));
    showToast(approved ? 'התיוג אושר' : 'התיוג לא יופיע');
  };

  return (
    <div className="narrow">
      <PageHeader title="התראות" backTo="/feed" />
      <ErrorMessage error={error} />

      {requests?.length > 0 && (
        <section>
          <h2 className="section-title">בקשות תיוג ({requests.length})</h2>
          <p className="muted section-note">תיוג מופיע רק אחרי שאתם מאשרים אותו.</p>
          <div className="stack">
            {requests.map((r) => (
              <TagRequestCard key={r.id} request={r} onAnswered={onAnswered} />
            ))}
          </div>
        </section>
      )}

      {page.items?.length > 0 && (
        <section>
          {requests?.length > 0 && <h2 className="section-title">כל ההתראות</h2>}
          <div className="list">
            {page.items.map((n) => (
              <NotificationItem key={n.id} notification={n} me={social.profile} />
            ))}
          </div>
        </section>
      )}
      {page.items?.length === 0 && !requests?.length && (
        <EmptyState icon="bell" card>
          אין התראות עדיין. כשמישהו {features.tags ? 'יעקוב, יאהב, יגיב או יתייג' : 'יעקוב, יאהב או יגיב'} — זה יופיע
          כאן.
        </EmptyState>
      )}
      {page.nextBefore && (
        <button type="button" className="btn ghost block" onClick={loadMore}>
          עוד התראות
        </button>
      )}
    </div>
  );
}
