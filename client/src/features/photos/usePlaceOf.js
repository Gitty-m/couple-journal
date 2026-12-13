import { useEffect, useState } from 'react';
import { photosApi } from '../../api/photos.api.js';

/** The name of the place where the first located photo was taken, or null while (or when) it isn't known. */
export function usePlaceOf(photos, spaceId) {
  const [place, setPlace] = useState(null);
  const id = photos.find((p) => p.status === 'ready' && p.latitude != null && p.longitude != null)?.id;

  useEffect(() => {
    setPlace(null);
    if (!id) return undefined;
    let active = true;
    photosApi.place(spaceId, id).then(
      (answer) => active && setPlace(answer.place),
      () => {}, // only a suggestion
    );
    return () => {
      active = false;
    };
  }, [id, spaceId]);

  return place;
}
