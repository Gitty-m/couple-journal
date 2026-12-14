import { useState } from 'react';
import Avatar from './Avatar.jsx';
import ProfileName from './ProfileName.jsx';
import { useProfileSearch } from './useProfileSearch.js';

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
  const [q, setQ] = useState('');
  const { found, notice } = useProfileSearch(q, { suggest });
  const shown = found.filter((p) => !excludeIds.includes(p.id)).slice(0, MAX_RESULTS);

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
      <p className="muted small-note" role="status">
        {notice}
      </p>
    </div>
  );
}
