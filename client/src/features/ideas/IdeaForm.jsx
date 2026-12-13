import { useState } from 'react';
import { ideasApi } from '../../api/ideas.api.js';
import { IDEA_CATEGORIES } from '../../constants/ideas.js';
import Icon from '../../components/common/Icon.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useChanged, useDirtyGuard } from '../../hooks/useDirtyGuard.js';
import { useSubmit } from '../../hooks/useSubmit.js';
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
  const { spaceIdForNew } = useSpace();
  const [category, setCategory] = useState(idea.category ?? 'dates');
  const [text, setText] = useState('');
  const [shareWithCouple, setShareWithCouple] = useState(false);
  useDirtyGuard(useChanged({ category, text }));

  const save = useSubmit(async () => {
    await ideasApi.create(spaceIdForNew(shareWithCouple), { category, text });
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
      <ChoiceChips
        name="category"
        label="סוג הרעיון"
        options={CATEGORY_OPTIONS}
        value={category}
        onChange={setCategory}
      />
      <FormField
        label="הרעיון"
        as="textarea"
        required
        maxLength={500}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <ShareWithCoupleField checked={shareWithCouple} onChange={setShareWithCouple} />
      <ErrorMessage error={save.error} />
      <button className="btn block" disabled={save.pending}>
        {save.pending ? 'שומר...' : 'שמירה'}
      </button>
    </form>
  );
}
