import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { ownStore } from '../utils/ownStore.js';

const PREFIX = 'kept:';
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * What is being written in a small form (an event, an idea, an answer, a comment), kept on this device as it's written, so
 * a refresh or another page doesn't lose it. (A memory has drafts of its own, with photos: memoryDrafts.) `name` says
 * which form; null keeps nothing. `initial` is what it holds before anything was written.
 *
 * `set` takes a value or a function of the last one. Call `forget` once it was saved, or left on purpose; `startOver`
 * also empties the form. `adapt` fits what was kept to how the form is opened now (on another day of the calendar).
 * `changed`: there is something in it to lose. `keptAt`: when what it opened with was written, or null.
 */
export function useKept(name, initial, { adapt = (kept) => kept } = {}) {
  const { user } = useAuth();
  const [empty] = useState(initial);
  const [found] = useState(() => {
    const kept = name && user && ownStore.read(user.id, PREFIX + name);
    return kept && Date.now() - new Date(kept.savedAt) < MAX_AGE_MS ? kept : null;
  });
  const [keptAt, setKeptAt] = useState(found?.savedAt ?? null);
  const [value, set] = useState(found ? adapt(found.value) : empty);
  const changed = JSON.stringify(value) !== JSON.stringify(empty);

  const userId = user?.id;
  const now = JSON.stringify(value);
  useEffect(() => {
    if (!name || !userId) return;
    if (changed) ownStore.write(userId, PREFIX + name, { value: JSON.parse(now), savedAt: new Date().toISOString() });
    else ownStore.remove(userId, PREFIX + name);
  }, [name, userId, now, changed]);

  const forget = () => name && userId && ownStore.remove(userId, PREFIX + name);
  const startOver = () => {
    forget();
    setKeptAt(null);
    set(empty);
  };
  return { value, set, changed, keptAt, forget, startOver };
}
