import { useRef, useState } from 'react';
import { STORY_BACKGROUNDS } from '../../constants/stories.js';
import LoadStatus from '../../components/common/LoadStatus.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import Icon from '../../components/common/Icon.jsx';
import { preparePhoto } from '../photos/preparePhoto.js';
import Avatar from '../social/Avatar.jsx';
import ProfileSearch from '../social/ProfileSearch.jsx';

function PhotoFields({ fields: { image }, set }) {
  const fileInput = useRef(null);
  const [imageError, setImageError] = useState(null);

  const pickImage = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const prepared = await preparePhoto(file);
      set({ image: { ...prepared, url: URL.createObjectURL(prepared.photo) } });
      setImageError(null);
    } catch {
      setImageError(new Error('לא הצלחנו לפתוח את התמונה (תמונות HEIC נפתחות רק באייפון)'));
    }
  };

  return (
    <>
      <input ref={fileInput} type="file" accept="image/*" hidden onChange={pickImage} />
      <button type="button" className="btn ghost block" onClick={() => fileInput.current.click()}>
        <Icon name="camera" size={17} />
        {image ? 'החלפת תמונה' : 'בחירת תמונה'}
      </button>
      <ErrorMessage error={imageError} />
    </>
  );
}

function TextFields({ fields, set }) {
  return (
    <div className="bg-swatches" role="radiogroup" aria-label="רקע">
      {Object.entries(STORY_BACKGROUNDS).map(([key, gradient]) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={fields.background === key}
          aria-label={key}
          className={fields.background === key ? 'on' : undefined}
          style={{ background: gradient }}
          onClick={() => set({ background: key })}
        />
      ))}
    </div>
  );
}

function ProfileFields({ fields: { refProfile }, set }) {
  if (!refProfile)
    return <ProfileSearch onPick={(profile) => set({ refProfile: profile })} suggest placeholder="על מי ממליצים?" />;
  return (
    <div className="picked">
      <Avatar profile={refProfile} size="sm" />
      <span dir="ltr">@{refProfile.handle}</span>
      <button type="button" className="link-btn" onClick={() => set({ refProfile: null })}>
        החלפה
      </button>
    </div>
  );
}

function MemoryFields({ fields, set, loaded, memories }) {
  if (loaded.error) return <LoadStatus of={loaded} title="החוויות לא נטענו" compact />;
  return (
    <div className="field">
      <label htmlFor="story-memory">איזו חוויה?</label>
      <select id="story-memory" value={fields.refMemoryId} onChange={(e) => set({ refMemoryId: e.target.value })}>
        <option value="">בחירה...</option>
        {memories?.map((m) => (
          <option key={m.id} value={m.id}>
            {m.mood} {m.title}
          </option>
        ))}
      </select>
      {memories?.length === 0 && (
        <p className="hint muted">
          {fields.visibility === 'public'
            ? 'לסטורי ציבורי אפשר לבחור רק חוויה שכבר משותפת (קישור או ציבורי).'
            : 'עוד אין חוויות ביומן הזה.'}
        </p>
      )}
    </div>
  );
}

const FIELDS = { photo: PhotoFields, text: TextFields, profile: ProfileFields, memory: MemoryFields };

/** What each kind of story asks for, beside its words. `draft` is what `useStoryDraft` returns. */
export default function StoryKindFields({ draft }) {
  const Fields = FIELDS[draft.fields.kind];
  return <Fields fields={draft.fields} set={draft.set} loaded={draft.loaded} memories={draft.memories} />;
}
