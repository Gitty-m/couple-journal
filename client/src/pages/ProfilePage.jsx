import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { blocksApi } from '../api/blocks.api.js';
import { socialApi } from '../api/social.api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useConfirm } from '../context/ConfirmContext.jsx';
import { useSocial } from '../context/SocialContext.jsx';
import { useSpace } from '../context/SpaceContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Icon from '../components/common/Icon.jsx';
import FollowButton from '../features/social/FollowButton.jsx';
import MemoryTile from '../features/social/MemoryTile.jsx';
import ProfileHeader from '../features/social/ProfileHeader.jsx';
import ReportButton from '../features/social/ReportButton.jsx';
import ShareButton from '../features/social/ShareButton.jsx';
import StoryViewer from '../features/stories/StoryViewer.jsx';

const TABS = [
  { value: 'memories', label: 'חוויות' },
  { value: 'tagged', label: 'תויגו' },
];

/** A profile, as the viewer may see it: its public memories, the ones it was tagged in, its stories. */
export default function ProfilePage() {
  const { handle } = useParams();
  const social = useSocial();
  const { features } = useAuth();
  const { setMode } = useSpace();
  const navigate = useNavigate();
  const showToast = useToast();
  const confirm = useConfirm();
  const as = social?.spaceId;
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('memories');
  const [list, setList] = useState({ items: null, nextBefore: null });
  const [stories, setStories] = useState(null);

  useEffect(() => {
    let active = true;
    setProfile(null);
    setError(null);
    socialApi.profile(handle, as).then(
      (p) => active && setProfile(p),
      (err) => active && setError(err),
    );
    return () => {
      active = false;
    };
  }, [handle, as]);

  useEffect(() => {
    let active = true;
    setList({ items: null, nextBefore: null });
    const load = tab === 'memories' ? socialApi.profileMemories(handle, as) : socialApi.profileTagged(handle, as);
    load.then(
      (r) => active && setList(r),
      () => active && setList({ items: [], nextBefore: null }),
    );
    return () => {
      active = false;
    };
  }, [handle, as, tab]);

  const loadMore = async () => {
    const more = await socialApi.profileMemories(handle, as, list.nextBefore);
    setList((l) => ({ items: [...l.items, ...more.items], nextBefore: more.nextBefore }));
  };

  const openStories = async () => setStories(await socialApi.profileStories(handle, as));

  const editOwn = () => {
    // Editing works on the journal we're in; switch to this profile's journal first.
    if (profile.spaceId !== social.spaceId) setMode(profile.kind);
    navigate('/profile/edit');
  };

  const block = async () => {
    const yes = await confirm({
      title: `לחסום את ${profile.displayName}?`,
      body: 'לא תראו אחד את השני, והמעקב ביניכם יבוטל. אפשר לבטל במרכז הפרטיות.',
      confirmLabel: 'חסימה',
      tone: 'danger',
    });
    if (!yes) return;
    await blocksApi.block(social.spaceId, profile.id);
    showToast('נחסם');
    navigate('/feed');
  };

  if (error) {
    return (
      <EmptyState icon="lock" card>
        הפרופיל לא נמצא, או שהוא פרטי.
        <br />
        <Link
          to={!social ? '/register' : features.explore ? '/feed?tab=explore' : '/feed'}
          className="btn small empty-cta"
        >
          {!social ? 'הצטרפות ליומן זוגי' : features.explore ? 'לפרופילים שכדאי להכיר' : 'לפיד'}
        </Link>
      </EmptyState>
    );
  }
  if (!profile) return <div className="card profile-header skeleton" aria-busy="true" aria-label="טוען" />;

  return (
    <div className="profile-page">
      <ProfileHeader profile={profile} onOpenStories={openStories}>
        {profile.isMine ? (
          <>
            <button type="button" className="btn small" onClick={editOwn}>
              <Icon name="pencil" size={15} />
              עריכת הפרופיל
            </button>
            <Link to="/privacy" className="btn ghost small">
              <Icon name="shield" size={15} />
              פרטיות
            </Link>
          </>
        ) : (
          <FollowButton
            profile={profile}
            onChange={(following) =>
              setProfile((p) => ({
                ...p,
                isFollowing: following,
                stats: { ...p.stats, followers: p.stats.followers + (following ? 1 : -1) },
              }))
            }
          />
        )}
        {profile.visibility === 'public' && (
          <ShareButton path={`/u/${profile.handle}`} title={profile.displayName} className="btn ghost small">
            <Icon name="send" size={15} />
            שיתוף
          </ShareButton>
        )}
        {social && !profile.isMine && (
          <>
            <button type="button" className="btn danger small" onClick={block}>
              חסימה
            </button>
            <ReportButton targetType="profile" targetId={profile.id} profile={profile} className="btn ghost small">
              <Icon name="flag" size={15} />
              דיווח
            </ReportButton>
          </>
        )}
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

      {features.tags && (
        <div className="tabs profile-tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={tab === t.value}
              className={tab === t.value ? 'on' : undefined}
              onClick={() => setTab(t.value)}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      <div className="memory-grid">
        {list.items?.map((m) => (
          <MemoryTile key={m.id} memory={m} />
        ))}
      </div>
      {list.items?.length === 0 && (
        <EmptyState icon={tab === 'memories' ? 'image' : 'tag'}>
          {tab === 'memories'
            ? profile.isMine
              ? 'עוד לא פרסמתם חוויות. בחוויות שלכם, בחרו "ציבורי" כדי שיופיעו כאן.'
              : 'עוד אין כאן חוויות ציבוריות.'
            : 'עוד אין תיוגים מאושרים.'}
        </EmptyState>
      )}
      {tab === 'memories' && list.nextBefore && (
        <button type="button" className="btn ghost block" onClick={loadMore}>
          עוד חוויות
        </button>
      )}

      {stories?.length > 0 && (
        <StoryViewer
          groups={[{ profile, stories }]}
          onClose={() => {
            setStories(null);
            setProfile((p) => ({ ...p, stories: { ...p.stories, unseen: false } }));
          }}
        />
      )}
    </div>
  );
}
