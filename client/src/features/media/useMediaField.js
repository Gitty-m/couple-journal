import { useCallback, useEffect, useRef, useState } from 'react';
import { mediaApi } from '../../api/media.api.js';
import { connection } from '../../api/connection.js';
import { newUuid } from '../../utils/uuid.js';
import { mergeAttached } from '../edits/mergeEdits.js';

/** The largest file of each kind, in MB. As the server's MAX_MEDIA_BYTES. */
export const MAX_MEDIA_MB = Object.freeze({ audio: 20, video: 100 });
const MB = 1024 * 1024;

const fromMemory = (item) => ({ ...item, key: item.id, status: 'ready' });
/** Uploaded for this form and not part of a memory yet. */
const isWaiting = (item) => item.isNew && item.id;
/** What a draft keeps of one: enough to play it and to save it. */
const toDraft = ({ id, spaceId, kind, mime, isNew }) => ({ id, spaceId, kind, mime, isNew });

/** The server keeps uploads nobody saved for a while: tells `onGone(ids)` which of the draft's are no longer there. */
function useDraftMedia(draft, spaceId, onGone) {
  const gone = useRef(onGone);
  useEffect(() => {
    const ids = (draft?.list ?? []).filter(isWaiting).map((item) => item.id);
    if (ids.length === 0) return;
    mediaApi.waiting(spaceId, ids).then(
      (waiting) => {
        const missing = ids.filter((id) => !waiting.some((item) => item.id === id));
        if (missing.length > 0) gone.current(missing);
      },
      () => {}, // Not known now. Saving would say
    );
  }, [draft, spaceId]);
}

/**
 * A memory's recordings and videos while it's written, as usePhotoField is for its photos: those it had, and new ones
 * uploaded at once to the journal `spaceId`, which belong to the memory only when it's saved (`toSend`). One that didn't
 * get to the server stays here, playable, and is sent again: a voice note can't be picked again as a photo can.
 * `draft`: those of a form that was left in the middle, from an earlier `toKeep`. `leave()` deletes what wasn't saved.
 * Each: { key, id, spaceId, kind, mime, isNew, status: 'uploading' | 'ready' | 'failed', sent, file, previewUrl, error },
 * where `sent` is how much of it is out, from 0 to 1.
 */
export function useMediaField(initial, spaceId, draft = null) {
  const [items, setItems] = useState(() => (draft?.list ?? initial ?? []).map(fromMemory));
  const [changed, setChanged] = useState(draft?.changed ?? false);
  const [lost, setLost] = useState(draft?.pending ?? 0); // Of the draft's, those that never got to the server
  const [tooLarge, setTooLarge] = useState(null); // The last one picked was: { kind, megabytes }
  const latest = useRef(items);
  const stops = useRef(new Map()); // key → how to stop its upload
  const open = useRef(true); // false once the form is gone

  /** Changes the list now, so whatever runs next in the same moment sees it. */
  const change = useCallback((update) => {
    latest.current = update(latest.current);
    setItems(latest.current);
  }, []);
  const patch = useCallback(
    (key, changes) => change((list) => list.map((item) => (item.key === key ? { ...item, ...changes } : item))),
    [change],
  );
  const discard = useCallback((id) => mediaApi.remove(spaceId, id).catch(() => {}), [spaceId]);

  const send = useCallback(
    async ({ key, file, kind }) => {
      const stop = new AbortController();
      stops.current.set(key, stop);
      try {
        const saved = await mediaApi.upload(spaceId, file, kind, {
          signal: stop.signal,
          onProgress: (sent) => patch(key, { sent }),
        });
        if (open.current && latest.current.some((item) => item.key === key)) patch(key, { ...saved, status: 'ready' });
        else discard(saved.id);
      } catch (error) {
        patch(key, { status: 'failed', error });
      } finally {
        stops.current.delete(key);
      }
    },
    [spaceId, patch, discard],
  );

  const add = useCallback(
    (file, kind) => {
      if (!open.current) return;
      // Said at once, and not after all of it was sent
      const isTooLarge = file.size > MAX_MEDIA_MB[kind] * MB;
      setTooLarge(isTooLarge ? { kind, megabytes: Math.ceil(file.size / MB) } : null);
      if (isTooLarge) return;
      const item = { key: newUuid(), file, kind, isNew: true, previewUrl: URL.createObjectURL(file) };
      setChanged(true);
      setLost(0);
      change((list) => [...list, { ...item, status: 'uploading', sent: 0 }]);
      send(item);
    },
    [change, send],
  );

  const retry = useCallback(
    (item) => {
      patch(item.key, { status: 'uploading', sent: 0, error: null });
      send(item);
    },
    [patch, send],
  );
  useEffect(
    () =>
      connection.subscribe(() => {
        const cutOff = connection.isOnline() ? latest.current.filter((item) => item.error?.status === 0) : [];
        cutOff.forEach(retry);
      }),
    [retry],
  );

  const remove = useCallback(
    (item) => {
      if (isWaiting(item)) discard(item.id);
      stops.current.get(item.key)?.abort();
      setTooLarge(null);
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      setChanged(true);
      change((list) => list.filter((other) => other.key !== item.key));
    },
    [change, discard],
  );

  /** The memory was saved by someone else meanwhile: `theirs` are its own now. Answers whether ours changed by it. */
  const takeIn = (base = [], theirs = []) => {
    const before = latest.current.map((item) => item.key).join();
    const mine = latest.current;
    change(() => mergeAttached({ base, mine, theirs: theirs.map(fromMemory), touched: changed }));
    return latest.current.map((item) => item.key).join() !== before;
  };

  useDraftMedia(draft, spaceId, (ids) => {
    change((list) => list.filter((item) => !ids.includes(item.id)));
    setLost((n) => n + ids.length);
  });
  useEffect(() => {
    open.current = true;
    const uploads = stops.current;
    return () => {
      open.current = false;
      for (const stop of uploads.values()) stop.abort();
      for (const { previewUrl } of latest.current) if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, []);

  const ready = items.filter((item) => item.status === 'ready');
  const ids = ready.map((item) => item.id);
  return {
    items,
    /** Something was added or removed since the form opened. */
    changed,
    uploading: items.some((item) => item.status === 'uploading'),
    /** Those that didn't get to the server: they aren't in what is saved. */
    failed: items.filter((item) => item.status === 'failed'),
    lost,
    tooLarge,
    /** What the save sends: in an edit, nothing when unchanged, so what the partner added meanwhile stays. */
    toSend: (isEdit) => (!isEdit || changed ? { mediaIds: ids } : {}),
    /** Whether the memory in the journal, with `saved` recordings and videos, has them all already. */
    isSaved: (saved = []) => !changed || saved.map((item) => item.id).join() === ids.join(),
    /** For a draft: a reload keeps what the server has, and only counts the rest. */
    toKeep: { list: ready.map(toDraft), changed, pending: items.length - ready.length + lost },
    add,
    retry,
    remove,
    takeIn,
    leave: () => latest.current.filter(isWaiting).forEach((item) => discard(item.id)),
  };
}
