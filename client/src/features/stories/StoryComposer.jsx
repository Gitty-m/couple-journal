import { useEffect, useRef, useState } from 'react';
import { memoriesApi } from '../../api/memories.api.js';
import { storiesApi } from '../../api/stories.api.js';
import { STORY_BACKGROUNDS, STORY_KINDS } from '../../constants/stories.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSocial } from '../../context/SocialContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import { useDirtyGuard } from '../../hooks/useDirtyGuard.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import ChoiceChips from '../../components/common/ChoiceChips.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import Icon from '../../components/common/Icon.jsx';
import FormField from '../../components/common/FormField.jsx';
import { preparePhoto } from '../photos/preparePhoto.js';
import Avatar from '../social/Avatar.jsx';
import GoPublicForm from '../social/GoPublicForm.jsx';
import ProfileSearch from '../social/ProfileSearch.jsx';
import StoryContent from './StoryContent.jsx';

const KIND_OPTIONS = STORY_KINDS.map((k) => ({
  value: k.value,
  label: (
    <>
      <Icon name={k.icon} size={15} />
      {k.label}
    </>
  ),
}));

/**
 * A new story, with a live preview: a photo, text on a background, a recommendation of a profile, or one of
 * our memories. Private ("just us") by default; sharing with everyone needs a public profile (GoPublicForm).
 */
export default function StoryComposer({ onDone }) {
  const social = useSocial();
  const { features } = useAuth();
  const { currentSpace } = useSpace();
  const isCouple = currentSpace.type === 'couple';
  const [kind, setKind] = useState('photo');
  const [text, setText] = useState('');
  const [background, setBackground] = useState('rose');
  const [image, setImage] = useState(null);
  const [imageError, setImageError] = useState(null);
  const [refProfile, setRefProfile] = useState(null);
  const [refMemoryId, setRefMemoryId] = useState('');
  const [visibility, setVisibility] = useState('private');
  const [tags, setTags] = useState([]);
  const [goPublic, setGoPublic] = useState(false);
  const fileInput = useRef(null);
  // Looking through the kinds of stories loses nothing; only what was put in one does.
  useDirtyGuard(Boolean(image || text.trim() || refProfile || refMemoryId || tags.length));

  const { data: memories } = useAsyncData(
    () => (kind === 'memory' ? memoriesApi.list(currentSpace.id) : Promise.resolve(null)),
    [kind, currentSpace.id],
  );
  // A story belongs to this journal's profile, so it can share this journal's memories;
  // a public story only ones that are shared already (its viewers must be able to open them).
  const choosable = (memories ?? []).filter(
    (m) => m.spaceId === currentSpace.id && (visibility === 'private' || m.visibility !== 'private'),
  );
  const refMemory = choosable.find((m) => m.id === refMemoryId);

  useEffect(() => () => image && URL.revokeObjectURL(image.url), [image]);

  const pickImage = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const prepared = await preparePhoto(file);
      setImage({ ...prepared, url: URL.createObjectURL(prepared.photo) });
      setImageError(null);
    } catch {
      setImageError(new Error('לא הצלחנו לפתוח את התמונה (תמונות HEIC נפתחות רק באייפון)'));
    }
  };

  // Recommending and tagging start with finding a profile, which is part of explore.
  const kindOptions = features.explore ? KIND_OPTIONS : KIND_OPTIONS.filter((k) => k.value !== 'profile');
  const canTag = features.tags && features.explore;

  const ready =
    (kind === 'photo' && image) ||
    (kind === 'text' && text.trim()) ||
    (kind === 'profile' && refProfile) ||
    (kind === 'memory' && refMemory);

  const submit = useSubmit(async () => {
    try {
      await storiesApi.create(
        social.spaceId,
        {
          kind,
          text,
          background,
          visibility,
          refProfileId: kind === 'profile' ? refProfile.id : undefined,
          refMemoryId: kind === 'memory' ? refMemory.id : undefined,
          tagProfileIds: visibility === 'public' ? tags.map((t) => t.id) : [],
        },
        kind === 'photo' ? image : null,
      );
      onDone(visibility === 'public' ? 'הסטורי עלה' : `הסטורי עלה, ${isCouple ? 'רק לשניכם' : 'רק לך'}`);
    } catch (err) {
      if (err.details?.code === 'profile_private') {
        setGoPublic(true);
        return;
      }
      throw err;
    }
  });

  if (goPublic) {
    return (
      <GoPublicForm
        spaceId={social.spaceId}
        onDone={() => {
          setGoPublic(false);
          submit.run();
        }}
        onCancel={() => setGoPublic(false)}
      />
    );
  }

  const draft = {
    kind,
    text,
    background,
    photoUrl: image?.url,
    refProfile,
    refMemory: refMemory && {
      id: refMemory.id,
      title: refMemory.title,
      place: refMemory.place,
      date: refMemory.date,
      coverPhotoId: refMemory.photos?.[0]?.id ?? null,
    },
    tags: visibility === 'public' ? tags : [],
  };

  return (
    <form
      className="form story-composer"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) submit.run();
      }}
    >
      <ChoiceChips name="story-kind" label="סוג הסטורי" options={kindOptions} value={kind} onChange={setKind} />

      <div className="story-composer-body">
        <div className="story-preview" aria-label="תצוגה מקדימה">
          <StoryContent story={draft} preview />
        </div>

        <div className="stack">
          {kind === 'photo' && (
            <>
              <input ref={fileInput} type="file" accept="image/*" hidden onChange={pickImage} />
              <button type="button" className="btn ghost block" onClick={() => fileInput.current.click()}>
                <Icon name="camera" size={17} />
                {image ? 'החלפת תמונה' : 'בחירת תמונה'}
              </button>
              <ErrorMessage error={imageError} />
            </>
          )}

          {kind === 'text' && (
            <div className="bg-swatches" role="radiogroup" aria-label="רקע">
              {Object.entries(STORY_BACKGROUNDS).map(([key, gradient]) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={background === key}
                  aria-label={key}
                  className={background === key ? 'on' : undefined}
                  style={{ background: gradient }}
                  onClick={() => setBackground(key)}
                />
              ))}
            </div>
          )}

          {kind === 'profile' &&
            (refProfile ? (
              <div className="picked">
                <Avatar profile={refProfile} size="sm" />
                <span dir="ltr">@{refProfile.handle}</span>
                <button type="button" className="link-btn" onClick={() => setRefProfile(null)}>
                  החלפה
                </button>
              </div>
            ) : (
              <ProfileSearch onPick={setRefProfile} suggest placeholder="על מי ממליצים?" />
            ))}

          {kind === 'memory' && (
            <div className="field">
              <label htmlFor="story-memory">איזו חוויה?</label>
              <select id="story-memory" value={refMemoryId} onChange={(e) => setRefMemoryId(e.target.value)}>
                <option value="">בחירה...</option>
                {choosable.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.mood} {m.title}
                  </option>
                ))}
              </select>
              {memories && choosable.length === 0 && (
                <p className="hint muted">
                  {visibility === 'public'
                    ? 'לסטורי ציבורי אפשר לבחור רק חוויה שכבר משותפת (קישור או ציבורי).'
                    : 'עוד אין חוויות ביומן הזה.'}
                </p>
              )}
            </div>
          )}

          <FormField
            label={kind === 'text' ? 'מה כותבים?' : 'כיתוב (לא חובה)'}
            as="textarea"
            rows={2}
            maxLength={300}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />

          <ChoiceChips
            name="story-visibility"
            label="מי יראה"
            options={[
              { value: 'private', label: isCouple ? 'רק אנחנו' : 'רק אני' },
              { value: 'public', label: 'עוקבים וכולם' },
            ]}
            value={visibility}
            onChange={setVisibility}
          />

          {canTag && visibility === 'public' && (
            <div className="field">
              <label>תיוג (מופיע אחרי שהמתויגים מאשרים)</label>
              {tags.length > 0 && (
                <ul className="tag-list">
                  {tags.map((t) => (
                    <li key={t.id} className="tag-chip">
                      <span dir="ltr">@{t.handle}</span>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label="הסרה"
                        onClick={() => setTags((l) => l.filter((x) => x.id !== t.id))}
                      >
                        <Icon name="x" size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <ProfileSearch onPick={(p) => setTags((l) => [...l, p])} excludeIds={tags.map((t) => t.id)} />
            </div>
          )}
        </div>
      </div>

      <p className="muted story-note">הסטורי נעלם אחרי 24 שעות.</p>
      <ErrorMessage error={submit.error} />
      <button className="btn block" disabled={!ready || submit.pending}>
        {submit.pending ? 'מעלה...' : 'שיתוף הסטורי'}
      </button>
    </form>
  );
}
