import { useState } from 'react';
import { profileApi } from '../../api/profile.api.js';
import { useSocial } from '../../context/SocialContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import Icon from '../../components/common/Icon.jsx';
import Modal from '../../components/common/Modal.jsx';
import GoPublicForm from '../social/GoPublicForm.jsx';
import ProfileName from '../social/ProfileName.jsx';

/** Whether the profile is public, and the way to change it. `onChange` runs after it did. */
export default function ProfileVisibilityCard({ profile, onChange }) {
  const { spaceId, setProfile } = useSocial();
  const showToast = useToast();
  const [goPublic, setGoPublic] = useState(false);
  const isPublic = profile.visibility === 'public';
  const we = profile.kind === 'couple';

  const makePrivate = useSubmit(async () => {
    setProfile(await profileApi.update(spaceId, { visibility: 'private' }));
    showToast('הפרופיל פרטי');
    await onChange();
  });

  return (
    <>
      <section className={`card privacy-status ${isPublic ? 'is-public' : 'is-private'}`}>
        <div className="privacy-status-top">
          <span className="privacy-status-icon">
            <Icon name={isPublic ? 'globe' : 'lock'} size={22} />
          </span>
          <div>
            <ProfileName profile={profile} />
            <b className="privacy-state">{isPublic ? 'הפרופיל ציבורי' : 'הפרופיל פרטי'}</b>
          </div>
        </div>
        <p className="muted">
          {isPublic
            ? `כולם יכולים למצוא ${we ? 'אתכם' : 'אותך'} ולראות רק את מה ש${we ? 'בחרתם' : 'בחרת'} לפרסם. כל השאר פרטי.`
            : `אף אחד לא רואה את הפרופיל. חוויה ששותפה בקישור נפתחת רק למי שקיבל אותו.`}
        </p>
        <ErrorMessage error={makePrivate.error} />
        {isPublic ? (
          <button
            type="button"
            className="btn ghost block"
            disabled={makePrivate.pending}
            onClick={() => makePrivate.run()}
          >
            <Icon name="lock" size={16} />
            להפוך את הפרופיל לפרטי
          </button>
        ) : (
          <button type="button" className="btn ghost block" onClick={() => setGoPublic(true)}>
            <Icon name="globe" size={16} />
            להפוך את הפרופיל לציבורי
          </button>
        )}
      </section>

      {goPublic && (
        <Modal title="פרופיל ציבורי" onClose={() => setGoPublic(false)}>
          <GoPublicForm
            spaceId={spaceId}
            onDone={async () => {
              setGoPublic(false);
              showToast('הפרופיל ציבורי');
              await onChange();
            }}
            onCancel={() => setGoPublic(false)}
          />
        </Modal>
      )}
    </>
  );
}
