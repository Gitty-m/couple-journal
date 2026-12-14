import { useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useChanged, useDirtyGuard } from '../../hooks/useDirtyGuard.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import { toIsoDate } from '../../utils/dates.js';
import FormField from '../../components/common/FormField.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';

/**
 * Edits the user's name and the couple's details. Every field is optional.
 * Once paired, the start date is shared (saved to the couple journal) and the partner's name comes from their own profile.
 */
export default function ProfileForm({ submitLabel = 'שמירה', onSaved, children }) {
  const { user, updateProfile } = useAuth();
  const { coupleSpace, partner, relationshipStart, updateCoupleProfile } = useSpace();
  const [form, setForm] = useState({
    name: user.name ?? '',
    partnerName: user.partnerName ?? '',
    relationshipStart: relationshipStart ?? '',
  });
  const [saved, setSaved] = useState(false);
  const set = (patch) => {
    setSaved(false);
    setForm((f) => ({ ...f, ...patch }));
  };

  useDirtyGuard(useChanged(form) && !saved);

  const save = useSubmit(async () => {
    const start = form.relationshipStart || null;
    if (coupleSpace) {
      await updateCoupleProfile({ relationshipStart: start });
      await updateProfile({ name: form.name });
    } else {
      await updateProfile({ ...form, relationshipStart: start });
    }
    setSaved(true);
    onSaved?.();
  });

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        save.run();
      }}
    >
      <div className={partner ? undefined : 'two'}>
        <FormField label="השם שלך" maxLength={50} value={form.name} onChange={(e) => set({ name: e.target.value })} />
        {!partner && (
          <FormField
            label="בן/בת הזוג"
            maxLength={50}
            value={form.partnerName}
            onChange={(e) => set({ partnerName: e.target.value })}
          />
        )}
      </div>
      <FormField
        label={coupleSpace ? 'מתי התחלתם להיות יחד? (משותף לשניכם)' : 'מתי התחלתם להיות יחד?'}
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
