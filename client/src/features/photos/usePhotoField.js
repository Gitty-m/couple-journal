import { useCallback, useEffect, useRef, useState } from 'react';
import { photosApi } from '../../api/photos.api.js';
import { connection } from '../../api/connection.js';
import { newUuid } from '../../utils/uuid.js';
import { mergeAttached } from '../edits/mergeEdits.js';
import { preparePhoto } from './preparePhoto.js';
import { stopsUploads } from './uploadErrors.js';
import { LIMITS } from '../../constants/limits.js';

export const MAX_PHOTOS = LIMITS.memoryPhotos;
/** Photos prepared and uploaded at the same time. */
const UPLOAD_CONCURRENCY = 3;

const fromMemory = (photo) => ({
  ...photo,
  key: photo.id,
  status: 'ready',
  previewUrl: photosApi.fileUrl(photo, 'thumb'),
});

/** Uploaded for this form and not part of a memory yet. */
const isWaiting = (photo) => photo.isNew && photo.id;

/** What a draft keeps of a photo: enough to show it and to save it. */
const toDraft = ({ id, spaceId, isNew, takenOn, latitude, longitude }) => ({
  id,
  spaceId,
  isNew,
  takenOn,
  latitude,
  longitude,
});

const NO_NOTES = { unopened: 0, tooMany: false, refused: null };

/** Sends these, a few at a time. Once the server takes no more, the ones still waiting are refused without trying. */
async function sendAll(photos, send, refuse) {
  const waiting = [...photos];
  const worker = async () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      const stop = await send(next.key, next.file);
      if (!stop) continue;
      const left = waiting.splice(0).map((p) => p.key);
      refuse(left, stop);
    }
  };
  await Promise.all(Array.from({ length: UPLOAD_CONCURRENCY }, worker));
}

/** Photos cut off by a lost connection are sent again once there is one. The server knows one it already has by its key. */
function useRetryOnceOnline(photos, retry) {
  useEffect(() => {
    const onChange = () => {
      const cutOff = connection.isOnline() ? photos.current.filter((p) => p.error?.status === 0) : [];
      cutOff.forEach(retry);
    };
    return connection.subscribe(onChange);
  }, [photos, retry]);
}

/** The server keeps photos nobody saved for a month: tells `onGone(ids)` which of the draft's are no longer there. */
function useDraftPhotos(draft, spaceId, onGone) {
  const gone = useRef(onGone);
  useEffect(() => {
    const ids = (draft?.list ?? []).filter(isWaiting).map((photo) => photo.id);
    if (ids.length === 0) return;
    photosApi.waiting(spaceId, ids).then(
      (waiting) => {
        const missing = ids.filter((id) => !waiting.some((photo) => photo.id === id));
        if (missing.length > 0) gone.current(missing);
      },
      () => {}, // Not known now. Saving would say
    );
  }, [draft, spaceId]);
}

/**
 * The photos of a memory being written. New ones are uploaded to the journal `spaceId` right away, and belong to
 * the memory only when it's saved with `photoIds` (in order; the first is the cover). `leave()` deletes the ones that
 * weren't saved. `draft`: the photos of a form that was left in the middle, from an earlier `toKeep`.
 * Each photo: { key, id, isNew, status: 'uploading' | 'ready' | 'failed', previewUrl, takenOn, latitude, longitude }.
 */
export function usePhotoField(initial, spaceId, draft = null) {
  const [photos, setPhotos] = useState(() =>
    // A draft from before 2027 has no journal on its new photos: they wait in this one
    (draft?.list ?? initial ?? []).map((photo) => fromMemory({ ...photo, spaceId: photo.spaceId ?? spaceId })),
  );
  const [changed, setChanged] = useState(draft?.changed ?? false);
  // What to say about the last photos that were picked. `refused`: { message, count }, when the server takes no more
  const [notes, setNotes] = useState(NO_NOTES);
  const [lost, setLost] = useState(draft?.pending ?? 0); // Of the draft's photos, the ones that have to be picked again
  const latest = useRef(photos);
  const open = useRef(true); // false once the form is gone

  /** Changes the list now, so whatever runs next in the same moment sees it. */
  const change = useCallback((update) => {
    latest.current = update(latest.current);
    setPhotos(latest.current);
  }, []);
  const patch = useCallback(
    (key, changes) => change((list) => list.map((p) => (p.key === key ? { ...p, ...changes } : p))),
    [change],
  );
  // The server deletes uploads nobody saved after a month, so a failure here leaves nothing behind for good.
  const discard = useCallback((id) => photosApi.remove(spaceId, id).catch(() => {}), [spaceId]);

  /** Takes out photos the server has no room for, and remembers why. */
  const refuse = useCallback(
    (keys, { message }) => {
      for (const p of latest.current) if (keys.includes(p.key) && p.previewUrl) URL.revokeObjectURL(p.previewUrl);
      change((list) => list.filter((p) => !keys.includes(p.key)));
      setNotes((n) => ({ ...n, refused: { message, count: (n.refused?.count ?? 0) + keys.length } }));
    },
    [change],
  );

  /** Uploads one. Returns the error when there's no point in sending the next ones. */
  const send = useCallback(
    async (key, file) => {
      let prepared;
      try {
        prepared = await preparePhoto(file);
      } catch {
        change((list) => list.filter((p) => p.key !== key));
        setNotes((n) => ({ ...n, unopened: n.unopened + 1 }));
        return null;
      }
      const stillHere = () => open.current && latest.current.some((p) => p.key === key);
      if (!stillHere()) return null;
      patch(key, { ...prepared.meta, previewUrl: URL.createObjectURL(prepared.photo) });
      try {
        const { id } = await photosApi.upload(spaceId, { ...prepared, uploadKey: key });
        if (stillHere()) patch(key, { id, spaceId, status: 'ready' });
        else discard(id);
      } catch (error) {
        if (stopsUploads(error)) {
          refuse([key], error);
          return error;
        }
        patch(key, { status: 'failed', error });
      }
      return null;
    },
    [change, patch, discard, refuse, spaceId],
  );

  const add = useCallback(
    async (files) => {
      const room = MAX_PHOTOS - latest.current.length;
      const chosen = files.slice(0, Math.max(0, room)).map((file) => ({
        key: newUuid(),
        file,
        isNew: true,
        status: 'uploading',
      }));
      setNotes({ ...NO_NOTES, tooMany: files.length > chosen.length });
      setLost(0);
      if (chosen.length === 0) return;
      setChanged(true);
      change((list) => [...list, ...chosen]);
      await sendAll(chosen, send, refuse);
    },
    [change, refuse, send],
  );

  const retry = useCallback(
    ({ key, file, previewUrl }) => {
      URL.revokeObjectURL(previewUrl);
      patch(key, { status: 'uploading', error: null });
      setNotes((n) => ({ ...n, refused: null }));
      return send(key, file);
    },
    [patch, send],
  );

  useRetryOnceOnline(latest, retry);

  const remove = useCallback(
    (photo) => {
      if (isWaiting(photo)) discard(photo.id);
      if (photo.file && photo.previewUrl) URL.revokeObjectURL(photo.previewUrl);
      setChanged(true);
      setNotes((n) => ({ ...n, tooMany: false, refused: null }));
      change((list) => list.filter((p) => p.key !== photo.key));
    },
    [change, discard],
  );

  const makeCover = useCallback(
    (photo) => {
      setChanged(true);
      change((list) => [list.find((p) => p.key === photo.key), ...list.filter((p) => p.key !== photo.key)]);
    },
    [change],
  );

  /** The memory was saved by someone else meanwhile: `theirs` are its photos now. Answers whether ours changed by it. */
  const takeIn = (base = [], theirs = []) => {
    const before = latest.current.map((p) => p.key).join();
    const mine = latest.current;
    change(() => mergeAttached({ base, mine, theirs: theirs.map(fromMemory), touched: changed }));
    return latest.current.map((p) => p.key).join() !== before;
  };

  useDraftPhotos(draft, spaceId, (ids) => {
    change((list) => list.filter((p) => !ids.includes(p.id)));
    setLost((n) => n + ids.length);
  });
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
      for (const { file, previewUrl } of latest.current) if (file && previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, []);

  const ready = photos.filter((p) => p.status === 'ready');
  return {
    photos,
    /** Photos were added, removed or reordered since the form opened. */
    changed,
    /** What to save, or undefined when the photos weren't touched (so a partner's change meanwhile isn't undone). */
    photoIds: changed ? ready.map((p) => p.id) : undefined,
    /** Whether the memory in the journal, with photos `saved`, has them all already. */
    isSaved: (saved = []) => !changed || saved.map((p) => p.id).join() === ready.map((p) => p.id).join(),
    /** For a draft: a reload keeps what the server has, and only counts the rest. */
    toKeep: { list: ready.map(toDraft), changed, pending: photos.length - ready.length + lost },
    uploading: photos.some((p) => p.status === 'uploading'),
    /** The ones that didn't get to the server: they aren't in `photoIds`. */
    failed: photos.filter((p) => p.status === 'failed'),
    /** Of the photos added now, how many the server has: { done, total }. */
    progress: { done: photos.filter(isWaiting).length, total: photos.filter((p) => p.file).length },
    lost,
    ...notes,
    add,
    retry,
    remove,
    makeCover,
    takeIn,
    /** The form is left without saving: what was uploaded for it goes. */
    leave: () => latest.current.filter(isWaiting).forEach((photo) => discard(photo.id)),
  };
}
