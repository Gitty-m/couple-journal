import { useEffect, useRef, useState } from 'react';
import { connection } from '../../api/connection.js';
import { useSubmit } from '../../hooks/useSubmit.js';

/** The browser doesn't always notice a connection that is back (a computer that woke up), so it is also tried. */
const TRY_AGAIN_MS = 10_000;

/**
 * Like useSubmit, for a save that may meet no connection: `waiting` is then true, nothing is shown as failed, and it is
 * sent again by itself once there is one, as long as the form is open. `action` must be safe to send twice.
 */
export function useSaveOnceOnline(action) {
  const [waiting, setWaiting] = useState(false);
  const { run, pending, error } = useSubmit(async () => {
    try {
      await action();
      setWaiting(false);
    } catch (err) {
      setWaiting(err.status === 0);
      if (err.status !== 0) throw err;
    }
  });

  const tryAgain = useRef(null);
  tryAgain.current = () => {
    if (!pending) run();
  };
  useEffect(() => {
    if (!waiting) return undefined;
    const stop = connection.subscribe(() => connection.isOnline() && tryAgain.current());
    const timer = setInterval(() => tryAgain.current(), TRY_AGAIN_MS);
    return () => {
      stop();
      clearInterval(timer);
    };
  }, [waiting]);

  return { run, pending, error, waiting };
}
