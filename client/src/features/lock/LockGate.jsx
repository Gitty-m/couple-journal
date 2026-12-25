import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { appLock } from './appLock.js';
import LockScreen from './LockScreen.jsx';

const LockContext = createContext(null);

/** The lock's settings for the signed-in person, `changed()` to call after they change, and `keepOpen()`. */
export function useAppLock() {
  return useContext(LockContext);
}

/**
 * Shows nothing of the journal while it is locked: when the app opens, and when it comes back to the screen after the
 * time the person chose. Whoever signs in has their own lock, locked until they open it, from the very first frame.
 * Until it is first opened the journal isn't in the page at all. Later the lock covers it, and what is under it stays as
 * it was: a form in the middle, a recording that runs, a photo that is being chosen (the phone's gallery hides the page).
 */
export default function LockGate({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [version, setVersion] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` says the stored lock changed
  const settings = useMemo(() => (userId ? appLock.read(userId) : null), [userId, version]);
  const [unlockedFor, setUnlockedFor] = useState(null);
  const hiddenAt = useRef(null);
  const locked = Boolean(settings) && unlockedFor !== userId;
  const [shownTo, setShownTo] = useState(null); // whose journal is in the page, covered or not
  if (!locked && shownTo !== userId) setShownTo(userId);

  useEffect(() => {
    if (!settings) return undefined;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt.current = Date.now();
        if (settings.afterMinutes === 0) setUnlockedFor(null);
        return;
      }
      const away = hiddenAt.current && Date.now() - hiddenAt.current;
      if (away && away >= settings.afterMinutes * 60_000) setUnlockedFor(null);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [settings]);

  const changed = useCallback(() => setVersion((v) => v + 1), []);

  // A wrong code in another tab or window of this device counts here too (appLock.recordFailure).
  useEffect(() => {
    if (!userId) return undefined;
    const onStorage = (event) => appLock.changedBy(event, userId) && changed();
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [userId, changed]);
  const unlock = useCallback(() => setUnlockedFor(userId), [userId]);
  // Setting the lock up here keeps this visit open: it locks from the next time.
  const value = useMemo(() => ({ settings, changed, keepOpen: unlock }), [settings, changed, unlock]);

  return (
    <LockContext.Provider value={value}>
      {(!locked || shownTo === userId) && children}
      {locked && <LockScreen user={user} settings={settings} onUnlock={unlock} onChange={changed} />}
    </LockContext.Provider>
  );
}
