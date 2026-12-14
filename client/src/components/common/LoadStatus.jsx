import { useEffect, useState } from 'react';
import { useConnection } from '../../hooks/useConnection.js';
import { problemUrl } from '../../features/problems/problemDetails.js';
import EmptyState from './EmptyState.jsx';
import Skeleton from './Skeleton.jsx';

/** What happened, and what it means. A refusal (4xx) comes with words of its own. */
function explain({ status, message }) {
  if (!status) return 'אין חיבור ליומן. כשהוא יחזור זה ייטען לבד, ואפשר גם לנסות עכשיו.';
  return status >= 500 ? 'הייתה תקלה בטעינה. מה ששמור ביומן לא נפגע.' : message;
}

/** "לנסות שוב", which says it's trying for as long as it does. */
function useRetry({ loading, reload }) {
  const [pressed, setPressed] = useState(false);
  useEffect(() => {
    if (!loading) setPressed(false);
  }, [loading]);
  const retry = () => {
    setPressed(true);
    reload();
  };
  return { retry, label: pressed ? 'מנסים שוב...' : 'לנסות שוב' };
}

/**
 * Stands where loaded content will be, so that loading, a failure and "nothing here yet" never look alike. `of` is what
 * useAsyncData returned. While there is nothing to show: a skeleton (`shape`, see Skeleton; null for none), or what went
 * wrong with a way to try again. Over content that couldn't be refreshed, one quiet line. Otherwise nothing.
 * An empty state belongs to the page, and only once there is data.
 * An error may come with a way out of its own (`action`: { label, run }) instead of trying again.
 * - `title`: what didn't load, e.g. "החוויות לא נטענו".
 * - `compact`: one line, for a part of a page. `asPage`: it stands instead of the whole page, with its title.
 */
export default function LoadStatus({ of, title, shape = 'rows', compact = false, asPage = false }) {
  const { data, error, stale, reload } = of;
  const online = useConnection();
  const { retry, label } = useRetry(of);

  // What failed for lack of a connection is loaded once it's back
  const waits = Boolean(error && !error.status);
  useEffect(() => {
    if (online && waits) reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online]);

  const action = error?.action ?? { label, run: retry };
  const button = (className) => (
    <button type="button" className={className} onClick={action.run}>
      {action.label}
    </button>
  );

  if (data !== null) {
    if (!stale || !online) return null; // With no connection the bar at the top says it (OfflineBar)
    return (
      <p className="load-line" role="status">
        לא הצלחנו לרענן. מוצג מה שנטען קודם. {button('link-btn')}
      </p>
    );
  }
  if (!error) return shape && <Skeleton shape={shape} />;
  if (compact)
    return (
      <p className="load-line" role="alert">
        {title}. {button('link-btn')}
      </p>
    );
  const Heading = asPage ? 'h1' : 'h2';
  return (
    <div role="alert">
      <EmptyState icon={error.status ? 'alert' : 'wifi-off'} card>
        <Heading className="empty-title">{title}</Heading>
        <p>{explain(error)}</p>
        {button('btn small empty-cta')}
        {error.status >= 500 && (
          <a href={problemUrl()} className="link-btn crash-report">
            לדווח על הבעיה
          </a>
        )}
      </EmptyState>
    </div>
  );
}
