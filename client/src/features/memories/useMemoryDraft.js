import { useEffect, useState } from 'react';
import { memoryDrafts } from './memoryDrafts.js';

/**
 * Keeps `draft` on this device as it changes, as long as there is something in it to keep (`dirty`).
 * Answers 'stored', 'refused' when the browser wouldn't store it, or null when there is nothing to store.
 */
export function useMemoryDraft(userId, draft, dirty) {
  const [status, setStatus] = useState(null);
  const now = JSON.stringify(draft);
  useEffect(() => {
    if (dirty) setStatus(memoryDrafts.save(userId, JSON.parse(now)) ? 'stored' : 'refused');
    else {
      memoryDrafts.remove(userId, JSON.parse(now).key);
      setStatus(null);
    }
  }, [userId, now, dirty]);
  return status;
}
