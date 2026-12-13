import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { feedApi } from '../api/feed.api.js';
import { socialApi } from '../api/social.api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocial } from '../context/SocialContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import PageHeader from '../components/common/PageHeader.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import Icon from '../components/common/Icon.jsx';
import Avatar from '../features/social/Avatar.jsx';
import FeedMemoryCard from '../features/social/FeedMemoryCard.jsx';
import { mergeFeed } from '../features/social/mergeFeed.js';
import ProfileName from '../features/social/ProfileName.jsx';
import ProfileSuggestions from '../features/social/ProfileSuggestions.jsx';
import StoriesBar from '../features/stories/StoriesBar.jsx';

const TABS = [
  { value: 'following', label: 'עוקבים' },
  { value: 'explore', label: 'גילוי' },
];

/**
 * The community's home, a full screen of its own: stories, then memories from who we follow (or everyone's, in
 * "גילוי"), and profiles worth knowing with a search (beside the feed on desktop, in "גילוי" on phones).
 */
export default function FeedPage() {
  const social = useSocial();
  const { features } = useAuth();
  const { openDialog, dataVersion } = useAppLayout();
  const [params, setParams] = useSearchParams();
  const tab = features.explore && params.get('tab') === 'explore' ? 'explore' : 'following';
  const showTab = (value) => setParams(value === 'explore' ? { tab: 'explore' } : {}, { replace: true });
  const [loadingMore, setLoadingMore] = useState(false);

  const {
    data: feed,
    error,
    setData: setFeed,
  } = useAsyncData(() => feedApi.get(social.spaceId, { tab }), [social.spaceId, tab], {
    version: dataVersion,
    merge: mergeFeed,
  });

  const { data: directory } = useAsyncData(
    () => (features.explore ? socialApi.directory(social.spaceId) : Promise.resolve(null)),
    [social.spaceId, features.explore],
  );
  const suggested = directory?.items.filter((p) => !p.isMine && !p.isFollowing).slice(0, 6) ?? [];

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const page = await feedApi.get(social.spaceId, { tab, before: feed.nextBefore });
      setFeed((f) => ({ items: [...f.items, ...page.items], nextBefore: page.nextBefore }));
    } finally {
      setLoadingMore(false);
    }
  };

  const me = social.profile;
  return (
    <div className="feed-layout">
      <div className="feed-main">
        <PageHeader title="קהילה" action={features.stories && 'סטורי'} onAction={() => openDialog('story')} />
        {features.stories && me && <StoriesBar onAdd={() => openDialog('story')} version={dataVersion} />}

        {features.explore && (
          <div className="tabs feed-tabs" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.value}
                type="button"
                role="tab"
                aria-selected={tab === t.value}
                className={tab === t.value ? 'on' : undefined}
                onClick={() => showTab(t.value)}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {me?.visibility === 'private' && (
          <p className="privacy-hint">
            <Icon name="lock" size={16} />
            <span>
              הפרופיל {me.kind === 'couple' ? 'שלכם' : 'שלך'} פרטי: {me.kind === 'couple' ? 'אתם רואים' : 'רואים'} את
              הפיד, אבל אף אחד לא {me.kind === 'couple' ? 'רואה אתכם' : 'רואה אותך'}.{' '}
              <Link to="/privacy">מרכז הפרטיות</Link>
            </span>
          </p>
        )}

        {tab === 'explore' && directory && <ProfileSuggestions suggested={suggested} row />}

        <ErrorMessage error={error} />
        {!feed && !error && <div className="card skeleton" aria-busy="true" aria-label="טוען" />}

        <div className="feed-list">
          {feed?.items.map((m) => (
            <FeedMemoryCard key={m.id} memory={m} />
          ))}
        </div>

        {feed?.items.length === 0 &&
          (tab === 'following' ? (
            <EmptyState icon="users" card>
              עוד אין כאן כלום. עקבו אחרי פרופילים, והחוויות שהם משתפים יופיעו כאן.
              {features.explore && (
                <>
                  <br />
                  <button type="button" className="btn small empty-cta" onClick={() => showTab('explore')}>
                    לפרופילים שכדאי להכיר
                  </button>
                </>
              )}
            </EmptyState>
          ) : (
            <EmptyState icon="globe" card>
              עוד אף אחד לא שיתף חוויה ציבורית. אולי תהיו הראשונים?
              <br />
              <Link to="/memories" className="btn small empty-cta">
                לחוויות שלנו
              </Link>
            </EmptyState>
          ))}

        {feed?.nextBefore && (
          <button type="button" className="btn ghost block" disabled={loadingMore} onClick={loadMore}>
            {loadingMore ? 'טוען...' : 'עוד חוויות'}
          </button>
        )}
      </div>

      <aside className="feed-aside">
        {me && (
          <div className="card me-card">
            <Link to={`/u/${me.handle}`} className="me-card-top">
              <Avatar profile={me} size="md" />
              <ProfileName profile={me} link={false} />
            </Link>
            <div className="me-card-links">
              <Link to={`/u/${me.handle}`}>
                <Icon name="user" size={16} />
                הפרופיל
              </Link>
              <Link to="/privacy">
                <Icon name="shield" size={16} />
                פרטיות
              </Link>
            </div>
          </div>
        )}
        {directory && <ProfileSuggestions suggested={suggested} />}
      </aside>
    </div>
  );
}
