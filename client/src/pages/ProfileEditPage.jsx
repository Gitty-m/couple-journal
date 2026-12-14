import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { profileApi } from '../api/profile.api.js';
import { PROFILE_VISIBILITY } from '../constants/visibility.js';
import { useSocial } from '../context/SocialContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useChanged, useDirtyGuard } from '../hooks/useDirtyGuard.js';
import { useSubmit } from '../hooks/useSubmit.js';
import PageHeader from '../components/common/PageHeader.jsx';
import ChoiceChips from '../components/common/ChoiceChips.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import LoadStatus from '../components/common/LoadStatus.jsx';
import Icon from '../components/common/Icon.jsx';
import FormField from '../components/common/FormField.jsx';
import { preparePhoto } from '../features/photos/preparePhoto.js';
import Avatar from '../features/social/Avatar.jsx';
import HandleField from '../features/social/HandleField.jsx';

const VISIBILITY_OPTIONS = Object.entries(PROFILE_VISIBILITY).map(([value, v]) => ({
  value,
  label: (
    <>
      <Icon name={v.icon} size={15} />
      {v.label}
    </>
  ),
}));

function ProfileEditor({ spaceId, profile, setProfile }) {
  const navigate = useNavigate();
  const showToast = useToast();
  const [form, setForm] = useState({
    displayName: profile.displayName,
    handle: profile.handle,
    bio: profile.bio,
    visibility: profile.visibility,
  });
  const [handleOk, setHandleOk] = useState(true);
  const fileInput = useRef(null);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  useDirtyGuard(useChanged(form));

  const save = useSubmit(async () => {
    const updated = await profileApi.update(spaceId, form);
    setProfile(updated);
    showToast('הפרופיל נשמר');
    navigate(`/u/${updated.handle}`);
  });

  const changeAvatar = useSubmit(async (file) => {
    setProfile(await profileApi.setAvatar(spaceId, await preparePhoto(file)));
    showToast('התמונה עודכנה');
  });

  const removeAvatar = useSubmit(async () => {
    setProfile(await profileApi.removeAvatar(spaceId));
  });

  return (
    <div className="narrow">
      <PageHeader
        title={profile.kind === 'couple' ? 'הפרופיל הזוגי' : 'הפרופיל האישי'}
        backTo={`/u/${profile.handle}`}
      />
      <div className="card form">
        <div className="avatar-edit">
          <Avatar profile={profile} size="lg" />
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const file = e.target.files[0];
              e.target.value = '';
              if (file) changeAvatar.run(file);
            }}
          />
          <div className="stack">
            <button
              type="button"
              className="btn ghost small"
              disabled={changeAvatar.pending}
              onClick={() => fileInput.current.click()}
            >
              {changeAvatar.pending ? 'מעלה...' : 'החלפת תמונה'}
            </button>
            {profile.avatarPhotoId && (
              <button type="button" className="link-btn" onClick={removeAvatar.run}>
                הסרת התמונה
              </button>
            )}
          </div>
        </div>
        <ErrorMessage error={changeAvatar.error} />

        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            save.run();
          }}
        >
          <FormField
            label="שם הפרופיל"
            required
            maxLength={60}
            value={form.displayName}
            onChange={(e) => set({ displayName: e.target.value })}
          />
          <HandleField
            spaceId={spaceId}
            value={form.handle}
            onChange={(handle) => set({ handle })}
            onAvailability={setHandleOk}
          />
          <FormField
            label="כמה מילים"
            as="textarea"
            rows={2}
            maxLength={160}
            value={form.bio}
            onChange={(e) => set({ bio: e.target.value })}
          />
          <ChoiceChips
            name="profile-visibility"
            label="מי יכול למצוא את הפרופיל"
            options={VISIBILITY_OPTIONS}
            value={form.visibility}
            onChange={(visibility) => set({ visibility })}
          />
          <p className="muted hint">
            {form.visibility === 'public'
              ? 'כולם יכולים למצוא את הפרופיל ולראות רק את החוויות שסימנתם כציבוריות.'
              : 'אף אחד לא רואה את הפרופיל. חוויות ששיתפתם בקישור עדיין נפתחות למי שקיבל אותו.'}
          </p>
          <ErrorMessage error={save.error} />
          <button className="btn block" disabled={save.pending || !handleOk || !form.displayName.trim()}>
            {save.pending ? 'שומר...' : 'שמירה'}
          </button>
        </form>
      </div>
    </div>
  );
}

/** Editing the current journal's profile: picture, name, @handle, a few words, and who can find it. */
export default function ProfileEditPage() {
  const { spaceId, profile, loadedProfile, setProfile } = useSocial();
  if (!profile) return <LoadStatus of={loadedProfile} title="הפרופיל לא נטען" shape="page" asPage />;
  // A fresh form per profile: switching journals while here never saves one profile's details onto the other.
  return <ProfileEditor key={profile.id} spaceId={spaceId} profile={profile} setProfile={setProfile} />;
}
