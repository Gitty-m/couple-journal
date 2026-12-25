import { useState } from 'react';
import { ideasApi } from '../../api/ideas.api.js';
import { IDEA_CATEGORIES } from '../../constants/ideas.js';
import Icon from '../../components/common/Icon.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useDirtyGuard } from '../../hooks/useDirtyGuard.js';
import { useKept } from '../../hooks/useKept.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import { newUuid } from '../../utils/uuid.js';
import DraftNotice from '../memories/DraftNotice.jsx';
import ChoiceChips from '../../components/common/ChoiceChips.jsx';
import FormField from '../../components/common/FormField.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import ShareWithCoupleField from '../spaces/ShareWithCoupleField.jsx';

const CATEGORY_OPTIONS = Object.entries(IDEA_CATEGORIES).map(([value, c]) => ({
  value,
  label: (
    <>
      <Icon name={c.icon} size={15} />
      {c.title}
    </>
  ),
}));

export default function IdeaForm({ idea = {}, onDone }) {
  const { currentSpace, spaceIdForNew } = useSpace();
  const kept = useKept(`idea:${currentSpace.id}`, {
    category: idea.category ?? 'dates',
    text: '',
    clientKey: newUuid(),
  });
  const { category, text, clientKey } = kept.value;
  const [shareWithCouple, setShareWithCouple] = useState(false);
  useDirtyGuard(kept.changed, kept.forget);

  const save = useSubmit(async () => {
    await ideasApi.create(spaceIdForNew(shareWithCouple), { category, text, clientKey });
    kept.forget();
    onDone(shareWithCouple ? 'הרעיון נשמר ושותף ביומן הזוגי' : 'הרעיון נשמר');
  });

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        save.run();
      }}
    >
      <DraftNotice draft={kept.keptAt && { savedAt: kept.keptAt }} onStartOver={kept.startOver} />
      <ChoiceChips
        name="category"
        label="סוג הרעיון"
        options={CATEGORY_OPTIONS}
        value={category}
        onChange={(next) => kept.set((now) => ({ ...now, category: next }))}
      />
      <FormField
        label="הרעיון"
        as="textarea"
        required
        maxLength={500}
        value={text}
        onChange={(e) => kept.set((now) => ({ ...now, text: e.target.value }))}
      />
      <ShareWithCoupleField checked={shareWithCouple} onChange={setShareWithCouple} />
      <ErrorMessage error={save.error} />
      <button className="btn block" disabled={save.pending}>
        {save.pending ? 'שומר...' : 'שמירה'}
      </button>
    </form>
  );
}
