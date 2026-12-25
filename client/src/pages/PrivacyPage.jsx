import { blocksApi } from '../api/blocks.api.js';
import { followsApi } from '../api/follows.api.js';
import { privacyApi } from '../api/privacy.api.js';
import { useConfirm } from '../context/ConfirmContext.jsx';
import { useSocial } from '../context/SocialContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAsyncData } from '../hooks/useAsyncData.js';
import PageHeader from '../components/common/PageHeader.jsx';
import LoadStatus from '../components/common/LoadStatus.jsx';
import LockdownCard from '../features/privacy/LockdownCard.jsx';
import PrivacyNumbers from '../features/privacy/PrivacyNumbers.jsx';
import ProfileRows from '../features/privacy/ProfileRows.jsx';
import ProfileVisibilityCard from '../features/privacy/ProfileVisibilityCard.jsx';
import SharedMemories from '../features/privacy/SharedMemories.jsx';

/** Everything this journal's profile shares, in one place, with a way to take any of it — or all of it — back. */
export default function PrivacyPage() {
  const { spaceId } = useSocial();
  const showToast = useToast();
  const confirm = useConfirm();
  const loaded = useAsyncData(() => privacyApi.summary(spaceId), [spaceId]);
  const { data: summary, reload: load, setData: setSummary } = loaded;

  const removeFollower = async (profile) => {
    const title = `להסיר את ${profile.displayName} מהעוקבים?`;
    if (!(await confirm({ title, confirmLabel: 'הסרה', tone: 'danger' }))) return;
    await followsApi.removeFollower(spaceId, profile.id);
    load();
  };

  const unblock = async (profile) => {
    await blocksApi.unblock(spaceId, profile.id);
    showToast(`החסימה של @${profile.handle} בוטלה`);
    load();
  };

  if (!summary)
    return (
      <div className="narrow">
        <PageHeader title="מרכז הפרטיות" backTo="/more" />
        <LoadStatus of={loaded} title="מרכז הפרטיות לא נטען" />
      </div>
    );
  const isCouple = summary.profile.kind === 'couple';

  return (
    <div className="narrow privacy-page">
      <PageHeader title="מרכז הפרטיות" backTo="/more" />
      <LoadStatus of={loaded} />
      <ProfileVisibilityCard profile={summary.profile} onChange={load} />
      <PrivacyNumbers summary={summary} />

      <h2 className="section-title">מה משותף עכשיו</h2>
      <SharedMemories spaceId={spaceId} memories={summary.shared} elsewhere={summary.sharedElsewhere} onChange={load} />

      <h2 className="section-title">מי עוקב {isCouple ? 'אחריכם' : 'אחריך'}</h2>
      <ProfileRows profiles={summary.followers} empty="עוד אין עוקבים." action="הסרה" onAction={removeFollower} />

      <h2 className="section-title">חסומים</h2>
      <p className="muted">
        חסימה מנתקת ביניכם: לא תראו אחד את השני ולא תעקבו. מה שפתוח לכל העולם, חוויות ופרופיל פתוח, פתוח לכל מי שיש לו
        קישור, גם בלי להתחבר, ולכן גם למי שחסמתם.
      </p>
      <ProfileRows
        profiles={summary.blocked}
        empty="לא חסמתם אף אחד. אפשר לחסום מדף הפרופיל של כל אחד."
        action="ביטול החסימה"
        onAction={unblock}
        link={false}
      />

      <LockdownCard isCouple={isCouple} onDone={(fresh) => setSummary(() => fresh)} />
    </div>
  );
}
