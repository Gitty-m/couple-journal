import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { appVersion } from '../../api/appVersion.js';
import { useAutoRefresh } from '../../hooks/useAutoRefresh.js';
import { unsaved } from '../../utils/unsaved.js';

const CHECK_MS = 5 * 60_000;
/** After what was waited for is done: long enough to read that it was saved. */
const AFTER_SAVING_MS = 1500;

const check = () => appVersion.check();

/**
 * "גרסה חדשה זמינה", once the server has a newer app than the one that is open. It never reloads on its own: only after
 * "לעדכן עכשיו", and then not before what is being written or uploaded here is done.
 */
export default function UpdateBar() {
  const offered = useSyncExternalStore(appVersion.subscribe, appVersion.isOffered);
  const isBusy = useSyncExternalStore(unsaved.subscribe, unsaved.any);
  const [waiting, setWaiting] = useState(false);
  useAutoRefresh(check, { intervalMs: CHECK_MS });

  // A part of the app that couldn't be fetched: maybe it belongs to a version that is gone
  useEffect(() => {
    window.addEventListener('vite:preloadError', check);
    return () => window.removeEventListener('vite:preloadError', check);
  }, []);

  useEffect(() => {
    if (!waiting || isBusy) return undefined;
    const timer = setTimeout(() => window.location.reload(), AFTER_SAVING_MS);
    return () => clearTimeout(timer);
  }, [waiting, isBusy]);

  const update = useCallback(() => {
    if (unsaved.any()) setWaiting(true);
    else window.location.reload();
  }, []);
  const later = () => {
    setWaiting(false);
    appVersion.postpone();
  };

  if (!offered) return null;
  return (
    <section className="update-bar" aria-label="עדכון היומן">
      <p role="status">{waiting ? 'יש כאן משהו שעוד לא נשמר. היומן יתעדכן כשתסיימו.' : 'גרסה חדשה זמינה'}</p>
      <div className="update-actions">
        {!waiting && (
          <button type="button" className="btn small" onClick={update}>
            לעדכן עכשיו
          </button>
        )}
        <button type="button" className="btn small ghost" onClick={later}>
          אחר כך
        </button>
      </div>
    </section>
  );
}
