import { Link, useSearchParams } from 'react-router-dom';
import { socialApi } from '../api/social.api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocial } from '../context/SocialContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import PageHeader from '../components/common/PageHeader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import LoadStatus from '../components/common/LoadStatus.jsx';
import Tabs from '../components/common/Tabs.jsx';
import Avatar from '../features/social/Avatar.jsx';
import FeedMemoryCard from '../features/social/FeedMemoryCard.jsx';
import EmptyFeed from '../features/social/EmptyFeed.jsx';
import PrivateProfileHint from '../features/social/PrivateProfileHint.jsx';
import ProfileName from '../features/social/ProfileName.jsx';
import ProfileSuggestions from '../features/social/ProfileSuggestions.jsx';
import { useFeed } from '../features/social/useFeed.js';
import StoriesBar from '../features/stories/StoriesBar.jsx';
import Settling from '../features/home/Settling.jsx';

const TABS = [
  { value: 'following', label: 'עוקבים' },
  { value: 'explore', label: 'גילוי' },
];

function MyCard({ profile }) {
  return (
    <div className="card">
      <Link to={`/u/${profile.handle}`} className="me-card-top">
        <Avatar profile={profile} size="md" />
        <ProfileName profile={profile} link={false} />
      </Link>
    </div>
  );
}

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
  const { loaded, more } = useFeed(social.spaceId, tab, dataVersion);
  const feed = loaded.data;
  const { data: directory } = useAsyncData(
    () => (features.explore ? socialApi.directory(social.spaceId) : Promise.resolve(null)),
    [social.spaceId, features.explore],
  );
  const suggested = directory?.items.filter((p) => !p.isMine && !p.isFollowing).slice(0, 6) ?? [];

  const me = social.profile;
  return (
    <div className="feed-layout">
      <div className="feed-main">
        <PageHeader title="קהילה" action={features.stories && 'סטורי'} onAction={() => openDialog('story')} />
        {/* The stories come above the tabs once the profile is in: until then nothing under the title shows */}
        <Settling of={social.loadedProfile} />
        {features.stories && me && <StoriesBar onAdd={() => openDialog('story')} version={dataVersion} />}

        {features.explore && <Tabs options={TABS} value={tab} onChange={showTab} className="feed-tabs" />}

        {me?.visibility === 'private' && <PrivateProfileHint profile={me} />}

        {tab === 'explore' && directory && <ProfileSuggestions suggested={suggested} row />}

        <LoadStatus of={loaded} title="הפיד לא נטען" shape="page" />

        <div className="feed-list">
          {feed?.items.map((m) => (
            <FeedMemoryCard key={m.id} memory={m} />
          ))}
        </div>

        {feed?.items.length === 0 && (
          <EmptyFeed tab={tab} onExplore={features.explore ? () => showTab('explore') : null} />
        )}

        <ErrorMessage error={more.error} />
        {feed?.nextBefore && (
          <button type="button" className="btn ghost block" disabled={more.pending} onClick={more.run}>
            {more.pending ? 'טוען...' : 'עוד חוויות'}
          </button>
        )}
      </div>

      <aside className="feed-aside">
        {me && <MyCard profile={me} />}
        {directory && <ProfileSuggestions suggested={suggested} />}
      </aside>
    </div>
  );
}
