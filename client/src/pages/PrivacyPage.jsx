import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { blocksApi } from '../api/blocks.api.js';
import { followsApi } from '../api/follows.api.js';
import { privacyApi } from '../api/privacy.api.js';
import { profileApi } from '../api/profile.api.js';
import { socialApi } from '../api/social.api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useConfirm } from '../context/ConfirmContext.jsx';
import { useSocial } from '../context/SocialContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useSubmit } from '../hooks/useSubmit.js';
import { formatDate } from '../utils/dates.js';
import PageHeader from '../components/common/PageHeader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import Icon from '../components/common/Icon.jsx';
import Modal from '../components/common/Modal.jsx';
import Avatar from '../features/social/Avatar.jsx';
import GoPublicForm from '../features/social/GoPublicForm.jsx';
import ProfileName from '../features/social/ProfileName.jsx';
import VisibilityPicker from '../features/social/VisibilityPicker.jsx';

/** Everything this journal's profile shares, in one place, with a way to take any of it — or all of it — back. */
export default function PrivacyPage() {
  const social = useSocial();
  const { features } = useAuth();
  const showToast = useToast();
  const confirm = useConfirm();
  const { spaceId } = social;
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState(null);
  const [goPublic, setGoPublic] = useState(false);

  const load = useCallback(() => privacyApi.summary(spaceId).then(setSummary, setError), [spaceId]);
  useEffect(() => {
    load();
  }, [load]);

  const setProfileVisibility = useSubmit(async (visibility) => {
    const updated = await profileApi.update(spaceId, { visibility });
    social.setProfile(updated);
    showToast(visibility === 'private' ? 'הפרופיל פרטי' : 'הפרופיל ציבורי');
    await load();
  });

  const lockdown = useSubmit(async () => {
    setSummary(await privacyApi.lockdown(spaceId));
    await social.reloadProfile();
    showToast('הכול פרטי עכשיו');
  });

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

  if (!summary) return <ErrorMessage error={error} />;
  const { profile } = summary;
  const isPublic = profile.visibility === 'public';
  const we = profile.kind === 'couple';
  const everything = features.stories ? 'הפרופיל, כל החוויות והסטוריז הפעילים' : 'הפרופיל וכל החוויות';
  const lockdownQuestion = {
    title: 'להפוך הכול לפרטי?',
    body: `${everything} יהיו גלויים רק לכם. אפשר לשתף שוב בכל רגע.`,
    confirmLabel: 'להפוך לפרטי',
  };

  return (
    <div className="narrow privacy-page">
      <PageHeader title="מרכז הפרטיות" backTo="/more" />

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
        <ErrorMessage error={setProfileVisibility.error} />
        {isPublic ? (
          <button
            type="button"
            className="btn ghost block"
            disabled={setProfileVisibility.pending}
            onClick={() => setProfileVisibility.run('private')}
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

      <dl className="privacy-numbers">
        <div>
          <dt>חוויות משותפות</dt>
          <dd>{summary.shared.length}</dd>
        </div>
        {features.stories && (
          <div>
            <dt>סטוריז ציבוריים</dt>
            <dd>{summary.publicStories}</dd>
          </div>
        )}
        <div>
          <dt>עוקבים</dt>
          <dd>{summary.followers.length}</dd>
        </div>
        {features.tags && (
          <div className="privacy-number-link">
            <dt>תיוגים לאישור</dt>
            <dd>
              <Link to="/notifications">
                {summary.pendingTags} <span className="sr-only">תיוגים לאישור</span>
              </Link>
            </dd>
          </div>
        )}
      </dl>

      <h2 className="section-title">מה משותף עכשיו</h2>
      {summary.shared.length === 0 ? (
        <p className="card privacy-empty">שום חוויה לא משותפת. הכול פרטי.</p>
      ) : (
        <div className="list">
          {summary.shared.map((m) => (
            <div key={m.id} className="row shared-row">
              {m.coverPhotoId ? (
                <img className="notification-thumb" src={socialApi.photoUrl(m.coverPhotoId)} alt="" />
              ) : (
                <span className="badge" aria-hidden="true">
                  <Icon name="image" size={20} />
                </span>
              )}
              <Link to={`/m/${m.id}`} className="body">
                <span className="title">{m.title}</span>
                <span className="sub">{formatDate(m.date)}</span>
              </Link>
              <VisibilityPicker memory={{ ...m, spaceId }} onChange={load} />
            </div>
          ))}
        </div>
      )}

      <h2 className="section-title">מי עוקב {we ? 'אחריכם' : 'אחריך'}</h2>
      {summary.followers.length === 0 ? (
        <p className="muted">עוד אין עוקבים.</p>
      ) : (
        <div className="list">
          {summary.followers.map((p) => (
            <div key={p.id} className="row">
              <Avatar profile={p} size="sm" />
              <span className="body">
                <ProfileName profile={p} />
              </span>
              <button type="button" className="btn ghost small" onClick={() => removeFollower(p)}>
                הסרה
              </button>
            </div>
          ))}
        </div>
      )}

      <h2 className="section-title">חסומים</h2>
      {summary.blocked.length === 0 ? (
        <p className="muted">לא חסמתם אף אחד. אפשר לחסום מדף הפרופיל של כל אחד.</p>
      ) : (
        <div className="list">
          {summary.blocked.map((p) => (
            <div key={p.id} className="row">
              <Avatar profile={p} size="sm" />
              <span className="body">
                <ProfileName profile={p} link={false} />
              </span>
              <button type="button" className="btn ghost small" onClick={() => unblock(p)}>
                ביטול החסימה
              </button>
            </div>
          ))}
        </div>
      )}

      <section className="card danger-zone">
        <h2>להפוך הכול לפרטי</h2>
        <p className="muted">
          בלחיצה אחת: {everything} {we ? 'יהיו גלויים רק לכם' : 'יהיו גלויים רק לך'}. העוקבים והתגובות נשמרים, ואפשר
          לשתף שוב מתי ש{we ? 'תרצו' : 'תרצה/י'}.
        </p>
        <ErrorMessage error={lockdown.error} />
        <button
          type="button"
          className="btn danger block"
          disabled={lockdown.pending}
          onClick={async () => (await confirm(lockdownQuestion)) && lockdown.run()}
        >
          {lockdown.pending ? 'רגע...' : 'להפוך הכול לפרטי'}
        </button>
      </section>

      {goPublic && (
        <Modal title="פרופיל ציבורי" onClose={() => setGoPublic(false)}>
          <GoPublicForm
            spaceId={spaceId}
            onDone={async () => {
              setGoPublic(false);
              showToast('הפרופיל ציבורי');
              await load();
            }}
            onCancel={() => setGoPublic(false)}
          />
        </Modal>
      )}
    </div>
  );
}
