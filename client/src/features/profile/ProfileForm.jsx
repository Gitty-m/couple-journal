import { useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import { toIsoDate } from '../../utils/dates.js';
import FormField from '../../components/common/FormField.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';

/** Edits the couple's profile. Every field is optional. */
export default function ProfileForm({ submitLabel = 'שמירה', onSaved, children }) {
  const { user, updateProfile } = useAuth();
  const [form, setForm] = useState({
    name: user.name ?? '',
    partnerName: user.partnerName ?? '',
    relationshipStart: user.relationshipStart ?? '',
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const save = useSubmit(async () => {
    const updated = await updateProfile({ ...form, relationshipStart: form.relationshipStart || null });
    onSaved?.(updated);
  });

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        save.run();
      }}
    >
      <div className="two">
        <FormField label="השם שלך" maxLength={50} value={form.name} onChange={(e) => set({ name: e.target.value })} />
        <FormField
          label="בן/בת הזוג"
          maxLength={50}
          value={form.partnerName}
          onChange={(e) => set({ partnerName: e.target.value })}
        />
      </div>
      <FormField
        label="מתי התחלתם להיות יחד?"
        type="date"
        max={toIsoDate()}
        value={form.relationshipStart}
        onChange={(e) => set({ relationshipStart: e.target.value })}
      />
      <ErrorMessage error={save.error} />
      <button className="btn block" disabled={save.pending}>
        {save.pending ? 'שומר...' : submitLabel}
      </button>
      {children}
    </form>
  );
}
