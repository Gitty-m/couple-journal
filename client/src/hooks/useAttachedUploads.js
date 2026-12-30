import { useCallback, useEffect, useRef, useState } from 'react';
import { connection } from '../api/connection.js';

// What the form fields of a memory's photos (usePhotoField) and of its recordings (useMediaField) share: a list that
// changes at once, uploads sent again when the connection is back, and a draft told which of its uploads the server no
// longer keeps. How each kind is prepared, sent and shown stays in its own hook.

/** Uploaded for this form and not part of a memory yet. */
export const isWaiting = (item) => item.isNew && item.id;

/**
 * The list, and `latest` (a ref) that is changed at once, so whatever runs next in the same moment sees it.
 * `change(update)` changes the whole list; `patch(key, changes)` one item of it. When the form goes, the previews made
 * here from files (object URLs) are let go.
 */
export function useLiveList(initial) {
  const [items, setItems] = useState(initial);
  const latest = useRef(items);
  const change = useCallback((update) => {
    latest.current = update(latest.current);
    setItems(latest.current);
  }, []);
  const patch = useCallback(
    (key, changes) => change((list) => list.map((item) => (item.key === key ? { ...item, ...changes } : item))),
    [change],
  );
  useEffect(
    () => () => {
      for (const { file, previewUrl } of latest.current) if (file && previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [],
  );
  return { items, latest, change, patch };
}

/** Uploads cut off by a lost connection are sent again once there is one. The server knows one it already has by its key. */
export function useRetryOnceOnline(latest, retry) {
  useEffect(
    () =>
      connection.subscribe(() => {
        const cutOff = connection.isOnline() ? latest.current.filter((item) => item.error?.status === 0) : [];
        cutOff.forEach(retry);
      }),
    [latest, retry],
  );
}

/**
 * The server keeps uploads nobody saved for a month: tells `onGone(ids)` which of the draft's are no longer there.
 * `askWaiting(spaceId, ids)`: which of them still wait (photosApi.waiting or mediaApi.waiting).
 */
export function useGoneFromDraft(draft, spaceId, askWaiting, onGone) {
  const gone = useRef(onGone);
  const ask = useRef(askWaiting);
  useEffect(() => {
    const ids = (draft?.list ?? []).filter(isWaiting).map((item) => item.id);
    if (ids.length === 0) return;
    ask.current(spaceId, ids).then(
      (waiting) => {
        const missing = ids.filter((id) => !waiting.some((item) => item.id === id));
        if (missing.length > 0) gone.current(missing);
      },
      () => {}, // Not known now. Saving would say
    );
  }, [draft, spaceId]);
}
