import { Link, useNavigate } from 'react-router-dom';
import { blocksApi } from '../../api/blocks.api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useSocial } from '../../context/SocialContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import Icon from '../../components/common/Icon.jsx';
import FollowButton from './FollowButton.jsx';
import ReportButton from './ReportButton.jsx';
import ShareButton from './ShareButton.jsx';

/** What can be done with a profile: edit ours, follow or block another, share a public one. */
export default function ProfileActions({ profile, onFollow }) {
  const social = useSocial();
  const { setMode } = useSpace();
  const navigate = useNavigate();
  const showToast = useToast();
  const confirm = useConfirm();

  const editOwn = () => {
    // Editing works on the journal we're in; switch to this profile's journal first.
    if (profile.spaceId !== social.spaceId) setMode(profile.kind);
    navigate('/profile/edit');
  };

  const block = async () => {
    const yes = await confirm({
      title: `לחסום את ${profile.displayName}?`,
      body: 'לא תראו אחד את השני, והמעקב ביניכם יבוטל. מה ששיתפתם עם כל העולם נשאר פתוח לכל מי שיש לו קישור. אפשר לבטל במרכז הפרטיות.',
      confirmLabel: 'חסימה',
      tone: 'danger',
    });
    if (!yes) return;
    await blocksApi.block(social.spaceId, profile.id);
    showToast('נחסם');
    navigate('/feed');
  };

  return (
    <>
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
        <FollowButton profile={profile} onChange={onFollow} />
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
    </>
  );
}
