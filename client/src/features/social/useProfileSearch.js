import { useEffect, useState } from 'react';
import { socialApi } from '../../api/social.api.js';
import { useSocial } from '../../context/SocialContext.jsx';

const AFTER_TYPING_MS = 250;
const NOTHING = { found: [], notice: null };

/**
 * Public profiles by name or @handle, other than our own, a moment after the typing stops. `found` is what there is so
 * far, and `notice` what to say instead when there is none, or when the search didn't work. With `suggest`, an empty
 * search finds the most followed ones.
 */
export function useProfileSearch(q, { suggest = false } = {}) {
  const spaceId = useSocial()?.spaceId;
  const [result, setResult] = useState(NOTHING);
  const term = q.trim().replace(/^@/, '');

  useEffect(() => {
    if (!term && !suggest) {
      setResult(NOTHING);
      return undefined;
    }
    let active = true;
    const show = (next) => active && setResult(next);
    const timer = setTimeout(() => {
      socialApi.directory(spaceId, { q: term }).then(
        (page) => {
          const found = page.items.filter((p) => !p.isMine);
          show({ found, notice: term && !found.length ? 'לא נמצאו פרופילים ציבוריים בשם הזה' : null });
        },
        () => show({ found: [], notice: 'החיפוש לא עבד עכשיו. כדאי לנסות שוב' }),
      );
    }, AFTER_TYPING_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [term, suggest, spaceId]);

  return { ...result, isSearching: Boolean(term) };
}
