import { useState } from 'react';
import { mediaApi } from '../../api/media.api.js';

/**
 * A memory's recordings and videos while it's written: those it had, and new ones uploaded at once (waiting in
 * `spaceId` until it's saved). One taken out that was never saved is deleted right away.
 */
export function useMediaField(initial = [], spaceId) {
  const [items, setItems] = useState(initial);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const saved = new Set(initial.map((item) => item.id));

  const add = async (file, kind) => {
    setError(null);
    setUploading(true);
    try {
      const item = await mediaApi.upload(spaceId, file, kind);
      setItems((list) => [...list, { ...item, isNew: true }]);
    } catch (err) {
      setError(err);
    } finally {
      setUploading(false);
    }
  };

  const remove = (item) => {
    setItems((list) => list.filter((other) => other.id !== item.id));
    if (!saved.has(item.id)) mediaApi.remove(item.spaceId, item.id).catch(() => {});
  };

  const ids = items.map((item) => item.id);
  const changed = ids.join() !== initial.map((item) => item.id).join();
  return {
    items,
    add,
    remove,
    uploading,
    error,
    mediaIds: ids,
    changed,
    /** What the save sends: in an edit, nothing when unchanged, so what the partner added meanwhile stays. */
    toSend: (isEdit) => (!isEdit || changed ? { mediaIds: ids } : {}),
  };
}
