import { useState } from 'react';
import { storiesApi } from '../../api/stories.api.js';
import { STORY_KINDS } from '../../constants/stories.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSocial } from '../../context/SocialContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import ChoiceChips from '../../components/common/ChoiceChips.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import Icon from '../../components/common/Icon.jsx';
import FormField from '../../components/common/FormField.jsx';
import GoPublicForm from '../social/GoPublicForm.jsx';
import StoryContent from './StoryContent.jsx';
import StoryKindFields from './StoryKindFields.jsx';
import StoryTagsField from './StoryTagsField.jsx';
import { useStoryDraft } from './useStoryDraft.js';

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
  const draft = useStoryDraft(currentSpace.id);
  const { fields, set } = draft;
  const { kind, visibility } = fields;
  const [goPublic, setGoPublic] = useState(false);

  // Recommending and tagging start with finding a profile, which is part of explore.
  const kindOptions = features.explore ? KIND_OPTIONS : KIND_OPTIONS.filter((k) => k.value !== 'profile');
  const canTag = features.tags && features.explore;

  const submit = useSubmit(async () => {
    try {
      await storiesApi.create(social.spaceId, draft.request(), kind === 'photo' ? fields.image : null);
      onDone(visibility === 'public' ? 'הסטורי עלה' : `הסטורי עלה, ${isCouple ? 'רק לשניכם' : 'רק לך'}`);
    } catch (err) {
      if (err.details?.code !== 'profile_private') throw err;
      setGoPublic(true);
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

  return (
    <form
      className="form story-composer"
      onSubmit={(e) => {
        e.preventDefault();
        if (draft.ready) submit.run();
      }}
    >
      <ChoiceChips
        name="story-kind"
        label="סוג הסטורי"
        options={kindOptions}
        value={kind}
        onChange={(next) => set({ kind: next })}
      />

      <div className="story-composer-body">
        <div className="story-preview" aria-label="תצוגה מקדימה">
          <StoryContent story={draft.story} preview />
        </div>

        <div className="stack">
          <StoryKindFields draft={draft} />

          <FormField
            label={kind === 'text' ? 'מה כותבים?' : 'כיתוב (לא חובה)'}
            as="textarea"
            rows={2}
            maxLength={300}
            value={fields.text}
            onChange={(e) => set({ text: e.target.value })}
          />

          <ChoiceChips
            name="story-visibility"
            label="מי יראה"
            options={[
              { value: 'private', label: isCouple ? 'רק אנחנו' : 'רק אני' },
              { value: 'public', label: 'עוקבים וכולם' },
            ]}
            value={visibility}
            onChange={(next) => set({ visibility: next })}
          />

          {canTag && visibility === 'public' && (
            <StoryTagsField tags={fields.tags} onChange={(tags) => set({ tags })} />
          )}
        </div>
      </div>

      <p className="muted story-note">הסטורי נעלם אחרי 24 שעות.</p>
      <ErrorMessage error={submit.error} />
      <button className="btn block" disabled={!draft.ready || submit.pending}>
        {submit.pending ? 'מעלה...' : 'שיתוף הסטורי'}
      </button>
    </form>
  );
}
