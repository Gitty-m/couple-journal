import { useEffect, useState } from 'react';
import { socialApi } from '../../api/social.api.js';
import { useSocial } from '../../context/SocialContext.jsx';
import ProfileCard from './ProfileCard.jsx';

const MAX_RESULTS = 8;

/**
 * Profiles worth knowing (`suggested`, which the feed loads), and a search by name or @handle that replaces them
 * while it has text. `row` lays the cards side by side (phones); otherwise they stack (the desktop column).
 */
export default function ProfileSuggestions({ suggested, row = false }) {
  const social = useSocial();
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);
  const term = q.trim().replace(/^@/, '');

  useEffect(() => {
    if (!term) {
      setResults(null);
      return undefined;
    }
    let active = true;
    const timer = setTimeout(() => {
      socialApi
        .directory(social.spaceId, { q: term })
        .then((page) => active && setResults(page.items.filter((p) => !p.isMine).slice(0, MAX_RESULTS)))
        .catch(() => active && setResults([]));
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [term, social.spaceId]);

  const shown = term ? (results ?? []) : suggested;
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
      {term && results?.length === 0 && <p className="muted small-note">לא נמצאו פרופילים ציבוריים בשם הזה</p>}
    </section>
  );
}
