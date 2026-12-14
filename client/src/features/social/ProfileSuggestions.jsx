import { useState } from 'react';
import ProfileCard from './ProfileCard.jsx';
import { useProfileSearch } from './useProfileSearch.js';

const MAX_RESULTS = 8;

/**
 * Profiles worth knowing (`suggested`, which the feed loads), and a search by name or @handle that replaces them
 * while it has text. `row` lays the cards side by side (phones); otherwise they stack (the desktop column).
 */
export default function ProfileSuggestions({ suggested, row = false }) {
  const [q, setQ] = useState('');
  const { found, notice, isSearching } = useProfileSearch(q);

  const shown = isSearching ? found.slice(0, MAX_RESULTS) : suggested;
  const title = suggested.length > 0 ? 'פרופילים שכדאי להכיר' : 'חיפוש פרופילים';

  return (
    <section className={`profile-suggestions${row ? ' in-row' : ''}`} aria-label={title}>
      <h2 className="section-title">{title}</h2>
      <input
        className="search-input"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="חיפוש לפי שם או @שם משתמש"
        aria-label="חיפוש פרופילים"
      />
      {shown.length > 0 && (
        <div className={row ? 'suggest-row' : 'stack'}>
          {shown.map((p) => (
            <ProfileCard key={p.id} profile={p} />
          ))}
        </div>
      )}
      <p className="muted small-note" role="status">
        {notice}
      </p>
    </section>
  );
}
