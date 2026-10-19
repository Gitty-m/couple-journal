import { useState } from 'react';
import { ideasApi } from '../../api/ideas.api.js';
import { IDEA_CATEGORIES } from '../../constants/ideas.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import ChoiceChips from '../../components/common/ChoiceChips.jsx';
import FormField from '../../components/common/FormField.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';

const CATEGORY_OPTIONS = Object.entries(IDEA_CATEGORIES).map(([value, c]) => ({
  value,
  label: `${c.emoji} ${c.title}`,
}));

export default function IdeaForm({ idea = {}, onDone }) {
  const [category, setCategory] = useState(idea.category ?? 'dates');
  const [text, setText] = useState('');

  const save = useSubmit(async () => {
    await ideasApi.create({ category, text });
    onDone('הרעיון נשמר 💡');
  });

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        save.run();
      }}
    >
      <ChoiceChips name="category" label="סוג הרעיון" options={CATEGORY_OPTIONS} value={category} onChange={setCategory} />
      <FormField label="הרעיון" as="textarea" required maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
      <ErrorMessage error={save.error} />
      <button className="btn block" disabled={save.pending}>
        {save.pending ? 'שומר...' : 'שמירה'}
      </button>
    </form>
  );
}
