import { useEffect } from 'react';
import { notificationsApi } from '../api/notifications.api.js';
import { tagsApi } from '../api/tags.api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocial } from '../context/SocialContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAsyncData } from '../hooks/useAsyncData.js';
import { useSubmit } from '../hooks/useSubmit.js';
import PageHeader from '../components/common/PageHeader.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import LoadStatus from '../components/common/LoadStatus.jsx';
import NotificationItem from '../features/social/NotificationItem.jsx';
import TagRequestCard from '../features/social/TagRequestCard.jsx';

/** Tag requests waiting for approval, then everything that happened (marked read on opening). */
export default function NotificationsPage() {
  const social = useSocial();
  const { features } = useAuth();
  const showToast = useToast();
  const { spaceId, setUnread } = social;
  const loaded = useAsyncData(async () => {
    const [requests, page] = await Promise.all([
      features.tags ? tagsApi.requests(spaceId) : [],
      notificationsApi.list(spaceId),
    ]);
    return { requests, ...page };
  }, [spaceId, features.tags]);
  const { requests, items, nextBefore } = loaded.data ?? {};

  const isShown = Boolean(items);
  useEffect(() => {
    if (!isShown) return;
    notificationsApi.markRead(spaceId).then(
      () => setUnread(0),
      () => {},
    );
  }, [isShown, spaceId, setUnread]);

  const more = useSubmit(async () => {
    const older = await notificationsApi.list(spaceId, nextBefore);
    loaded.setData((d) => ({ ...d, items: [...d.items, ...older.items], nextBefore: older.nextBefore }));
  });

  const onAnswered = (tagId, approved) => {
    loaded.setData((d) => ({ ...d, requests: d.requests.filter((r) => r.id !== tagId) }));
    showToast(approved ? 'התיוג אושר' : 'התיוג לא יופיע');
  };

  return (
    <div className="narrow">
      <PageHeader title="התראות" backTo="/feed" />
      <LoadStatus of={loaded} title="ההתראות לא נטענו" />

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

      {items?.length > 0 && (
        <section>
          {requests?.length > 0 && <h2 className="section-title">כל ההתראות</h2>}
          <div className="list">
            {items.map((n) => (
              <NotificationItem key={n.id} notification={n} me={social.profile} />
            ))}
          </div>
        </section>
      )}
      {items?.length === 0 && !requests.length && (
        <EmptyState icon="bell" card>
          אין התראות עדיין. כשמישהו {features.tags ? 'יעקוב, יאהב, יגיב או יתייג' : 'יעקוב, יאהב או יגיב'}, זה יופיע
          כאן.
        </EmptyState>
      )}
      <ErrorMessage error={more.error} />
      {nextBefore && (
        <button type="button" className="btn ghost block" disabled={more.pending} onClick={more.run}>
          עוד התראות
        </button>
      )}
    </div>
  );
}
