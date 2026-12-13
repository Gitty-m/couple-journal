import { useEffect, useState } from 'react';
import { socialApi } from '../../api/social.api.js';
import { useSocial } from '../../context/SocialContext.jsx';
import Avatar from './Avatar.jsx';
import ProfileName from './ProfileName.jsx';

const MAX_RESULTS = 6;

/**
 * Finds public profiles by handle or name. With `suggest`, an empty box shows the most followed ones.
 * Our own profiles and `excludeIds` are left out.
 */
export default function ProfileSearch({
  onPick,
  excludeIds = [],
  suggest = false,
  placeholder = 'חיפוש לפי שם או @שם משתמש',
}) {
  const social = useSocial();
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);

  useEffect(() => {
    const term = q.trim().replace(/^@/, '');
    if (!term && !suggest) {
      setResults([]);
      return undefined;
    }
    let active = true;
    const timer = setTimeout(() => {
      socialApi
        .directory(social?.spaceId, { q: term })
        .then((r) => active && setResults(r.items.filter((p) => !p.isMine)))
        .catch(() => {});
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q, suggest, social?.spaceId]);

  const shown = results.filter((p) => !excludeIds.includes(p.id)).slice(0, MAX_RESULTS);

  return (
    <div className="profile-search">
      <input
        className="search-input"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={placeholder}
        aria-label="חיפוש פרופיל"
      />
      {shown.length > 0 && (
        <ul className="search-results">
          {shown.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="row plain-row"
                onClick={() => {
                  onPick(p);
                  setQ('');
                }}
              >
                <Avatar profile={p} size="sm" />
                <span className="body">
                  <ProfileName profile={p} link={false} />
                </span>
                <span className="chevron" aria-hidden="true">
                  +
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {q.trim() && shown.length === 0 && <p className="muted small-note">לא נמצאו פרופילים ציבוריים בשם הזה</p>}
    </div>
  );
}
