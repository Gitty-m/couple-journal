import { useEffect, useState } from 'react';
import { socialApi } from '../api/social.api.js';
import { useSocial } from '../context/SocialContext.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import ProfileCard from '../features/social/ProfileCard.jsx';

/** Discovering public profiles: the most followed first, or a search by name or @handle. */
export default function ProfilesPage() {
  const social = useSocial();
  const [q, setQ] = useState('');
  const [page, setPage] = useState({ items: null, nextOffset: null });
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      socialApi.directory(social.spaceId, { q: q.trim().replace(/^@/, '') }).then(
        (r) => active && setPage(r),
        (err) => active && setError(err),
      );
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q, social.spaceId]);

  const loadMore = async () => {
    const more = await socialApi.directory(social.spaceId, { q: q.trim(), offset: page.nextOffset });
    setPage((p) => ({ items: [...p.items, ...more.items], nextOffset: more.nextOffset }));
  };

  return (
    <>
      <PageHeader title="גילוי פרופילים" backTo="/feed" />
      <input
        className="search-input page-search"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="חיפוש לפי שם או @שם משתמש"
        aria-label="חיפוש פרופילים"
      />
      <ErrorMessage error={error} />
      <div className="profile-grid">
        {page.items?.map((p) => (
          <ProfileCard key={p.id} profile={p} />
        ))}
      </div>
      {page.items?.length === 0 && (
        <EmptyState emoji="🔎" card>
          {q ? 'לא נמצאו פרופילים ציבוריים בשם הזה.' : 'עוד אין פרופילים ציבוריים. הפרופיל שלכם יכול להיות הראשון!'}
        </EmptyState>
      )}
      {page.nextOffset !== null && page.items && (
        <button type="button" className="btn ghost block" onClick={loadMore}>
          עוד פרופילים
        </button>
      )}
    </>
  );
}
