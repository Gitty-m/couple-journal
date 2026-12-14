import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocial } from '../context/SocialContext.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import LoadStatus from '../components/common/LoadStatus.jsx';
import Icon from '../components/common/Icon.jsx';
import Tabs from '../components/common/Tabs.jsx';
import MemoryTile from '../features/social/MemoryTile.jsx';
import ProfileActions from '../features/social/ProfileActions.jsx';
import ProfileHeader from '../features/social/ProfileHeader.jsx';
import ProfileMissing from '../features/social/ProfileMissing.jsx';
import { useProfile } from '../features/social/useProfile.js';
import StoryViewer from '../features/stories/StoryViewer.jsx';

const TABS = [
  { value: 'memories', label: 'חוויות' },
  { value: 'tagged', label: 'תויגו' },
];

function nothingIn(tab, isMine) {
  if (tab === 'tagged') return 'עוד אין תיוגים מאושרים.';
  if (isMine) return 'עוד לא פרסמתם חוויות. בחוויות שלכם, בחרו "ציבורי" כדי שיופיעו כאן.';
  return 'עוד אין כאן חוויות ציבוריות.';
}

/** A profile, as the viewer may see it: its public memories, the ones it was tagged in, its stories. */
export default function ProfilePage() {
  const { handle } = useParams();
  const social = useSocial();
  const { features } = useAuth();
  const [tab, setTab] = useState('memories');
  const { loaded, list, more, stories, openStories, closeStories, setFollowing } = useProfile(
    handle,
    social?.spaceId,
    tab,
  );
  const profile = loaded.data;

  if (loaded.error?.status === 404) return <ProfileMissing />;
  if (!profile) return <LoadStatus of={loaded} title="הפרופיל לא נטען" shape="page" asPage />;

  return (
    <div className="profile-page">
      <ProfileHeader profile={profile} onOpenStories={openStories.run}>
        <ProfileActions profile={profile} onFollow={setFollowing} />
      </ProfileHeader>

      {profile.hidden && (
        <div className="banner">
          <Icon name="ban" size={18} />
          <div>
            הפרופיל הוסתר מהקהילה בעקבות דיווח. רק {profile.kind === 'couple' ? 'שניכם רואים' : 'את/ה רואה'} אותו.
          </div>
        </div>
      )}

      {profile.isMine && profile.visibility === 'private' && (
        <div className="banner">
          <Icon name="lock" size={18} />
          <div>
            הפרופיל פרטי: רק {profile.kind === 'couple' ? 'שניכם רואים' : 'את/ה רואה'} את הדף הזה. כשתשתפו חוויה עם
            כולם, נציע להפוך אותו לציבורי.
          </div>
        </div>
      )}

      {features.tags && <Tabs options={TABS} value={tab} onChange={setTab} className="profile-tabs" />}

      <LoadStatus of={list} title={tab === 'memories' ? 'החוויות לא נטענו' : 'התיוגים לא נטענו'} shape="cards" />
      <div className="memory-grid">
        {list.data?.items.map((m) => (
          <MemoryTile key={m.id} memory={m} />
        ))}
      </div>
      {list.data?.items.length === 0 && (
        <EmptyState icon={tab === 'memories' ? 'image' : 'tag'}>{nothingIn(tab, profile.isMine)}</EmptyState>
      )}
      <ErrorMessage error={more.error || openStories.error} />
      {tab === 'memories' && list.data?.nextBefore && (
        <button type="button" className="btn ghost block" disabled={more.pending} onClick={more.run}>
          עוד חוויות
        </button>
      )}

      {stories?.length > 0 && <StoryViewer groups={[{ profile, stories }]} onClose={closeStories} />}
    </div>
  );
}
