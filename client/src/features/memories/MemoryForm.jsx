import { useState } from 'react';
import { memoriesApi } from '../../api/memories.api.js';
import { MOODS } from '../../constants/ideas.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import { toIsoDate } from '../../utils/dates.js';
import ChoiceChips from '../../components/common/ChoiceChips.jsx';
import FormField from '../../components/common/FormField.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';

const MOOD_OPTIONS = MOODS.map((m) => ({ value: m, label: m }));

export default function MemoryForm({ memory = {}, onDone }) {
  const isEdit = Boolean(memory.id);
  const [form, setForm] = useState({
    title: memory.title ?? '',
    date: memory.date ?? toIsoDate(),
    mood: memory.mood ?? MOODS[0],
    text: memory.text ?? '',
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const save = useSubmit(async () => {
    await (isEdit ? memoriesApi.update(memory.id, form) : memoriesApi.create(form));
    onDone('החוויה נשמרה 📸');
  });
  const remove = useSubmit(async () => {
    await memoriesApi.remove(memory.id);
    onDone('החוויה נמחקה');
  });

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        save.run();
      }}
    >
      <FormField
        label="מה עשיתם?"
        required
        maxLength={120}
        value={form.title}
        onChange={(e) => set({ title: e.target.value })}
        placeholder="למשל: שקיעה בחוף בית ינאי"
      />
      <FormField label="מתי?" type="date" required value={form.date} onChange={(e) => set({ date: e.target.value })} />
      <ChoiceChips name="mood" label="איך היה?" options={MOOD_OPTIONS} value={form.mood} onChange={(mood) => set({ mood })} />
      <FormField
        label="כמה מילים לזכור"
        as="textarea"
        maxLength={5000}
        value={form.text}
        onChange={(e) => set({ text: e.target.value })}
      />
      <ErrorMessage error={save.error || remove.error} />
      <button className="btn block" disabled={save.pending}>
        {save.pending ? 'שומר...' : 'שמירה'}
      </button>
      {isEdit && (
        <button
          type="button"
          className="btn danger block"
          disabled={remove.pending}
          onClick={() => window.confirm('למחוק את החוויה?') && remove.run()}
        >
          מחיקה
        </button>
      )}
    </form>
  );
}
