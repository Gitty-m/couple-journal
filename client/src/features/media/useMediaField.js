import { useCallback, useEffect, useRef, useState } from 'react';
import { mediaApi } from '../../api/media.api.js';
import { newUuid } from '../../utils/uuid.js';
import { mergeAttached } from '../edits/mergeEdits.js';
import { LIMITS } from '../../constants/limits.js';
import { isWaiting, useGoneFromDraft, useLiveList, useRetryOnceOnline } from '../../hooks/useAttachedUploads.js';

/** The largest file of each kind, in MB. */
export const MAX_MEDIA_MB = LIMITS.mediaMb;
const MB = 1024 * 1024;

const fromMemory = (item) => ({ ...item, key: item.id, status: 'ready' });
/** What a draft keeps of one: enough to play it and to save it. */
const toDraft = ({ id, spaceId, kind, mime, isNew }) => ({ id, spaceId, kind, mime, isNew });

/**
 * A memory's recordings and videos while it's written, as usePhotoField is for its photos: those it had, and new ones
 * uploaded at once to the journal `spaceId`, which belong to the memory only when it's saved (`toSend`). One that didn't
 * get to the server stays here, playable, and is sent again: a voice note can't be picked again as a photo can.
 * `draft`: those of a form that was left in the middle, from an earlier `toKeep`. `leave()` deletes what wasn't saved.
 * Each: { key, id, spaceId, kind, mime, isNew, status: 'uploading' | 'ready' | 'failed', sent, file, previewUrl, error },
 * where `sent` is how much of it is out, from 0 to 1.
 */
export function useMediaField(initial, spaceId, draft = null) {
  const [first] = useState(() => (draft?.list ?? initial ?? []).map(fromMemory));
  const { items, latest, change, patch } = useLiveList(first);
  const [changed, setChanged] = useState(draft?.changed ?? false);
  const [lost, setLost] = useState(draft?.pending ?? 0); // Of the draft's, those that never got to the server
  const [tooLarge, setTooLarge] = useState(null); // The last one picked was: { kind, megabytes }
  const stops = useRef(new Map()); // key → how to stop its upload
  const open = useRef(true); // false once the form is gone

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
    [spaceId, latest, patch, discard],
  );

  const add = useCallback(
    (file, kind) => {
      if (!open.current || latest.current.length >= LIMITS.memoryMedia) return;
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
    [latest, change, send],
  );

  const retry = useCallback(
    (item) => {
      patch(item.key, { status: 'uploading', sent: 0, error: null });
      send(item);
    },
    [patch, send],
  );
  useRetryOnceOnline(latest, retry);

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

  useGoneFromDraft(draft, spaceId, mediaApi.waiting, (ids) => {
    change((list) => list.filter((item) => !ids.includes(item.id)));
    setLost((n) => n + ids.length);
  });
  useEffect(() => {
    open.current = true;
    const uploads = stops.current;
    return () => {
      open.current = false;
      for (const stop of uploads.values()) stop.abort();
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
    /** It holds as many as a memory may (the server refuses more): nothing more is added. */
    isFull: items.length >= LIMITS.memoryMedia,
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
