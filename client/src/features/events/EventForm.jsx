import { useState } from 'react';
import { eventsApi } from '../../api/events.api.js';
import { EVENT_TYPES } from '../../constants/eventTypes.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import ChoiceChips from '../../components/common/ChoiceChips.jsx';
import FormField from '../../components/common/FormField.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';

const TYPE_OPTIONS = Object.entries(EVENT_TYPES).map(([value, t]) => ({ value, label: `${t.emoji} ${t.label}` }));

/** Create or edit an event. `event` may be an existing event or a preset like { type: 'date' }. */
export default function EventForm({ event = {}, onDone }) {
  const { user } = useAuth();
  const isEdit = Boolean(event.id);
  const initialType = event.type ?? 'anniversary';

  const [form, setForm] = useState({
    type: initialType,
    title: event.title ?? '',
    date: event.date ?? '',
    yearly: event.yearly ?? EVENT_TYPES[initialType].yearly,
    notes: event.notes ?? '',
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const save = useSubmit(async () => {
    await (isEdit ? eventsApi.update(event.id, form) : eventsApi.create(form));
    onDone('נשמר 💕');
  });
  const remove = useSubmit(async () => {
    await eventsApi.remove(event.id);
    onDone('האירוע נמחק');
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    save.run();
  };

  return (
    <form className="form" onSubmit={handleSubmit}>
      <ChoiceChips
        name="type"
        label="סוג האירוע"
        options={TYPE_OPTIONS}
        value={form.type}
        onChange={(type) => set({ type, yearly: EVENT_TYPES[type].yearly })}
      />
      <FormField
        label="שם האירוע"
        required
        maxLength={100}
        value={form.title}
        onChange={(e) => set({ title: e.target.value })}
        placeholder={user?.partnerName ? `למשל: יום ההולדת של ${user.partnerName}` : 'למשל: יום הנישואין שלנו'}
      />
      <FormField label="תאריך" type="date" required value={form.date} onChange={(e) => set({ date: e.target.value })} />
      <label className="check">
        <input type="checkbox" checked={form.yearly} onChange={(e) => set({ yearly: e.target.checked })} />
        חוזר כל שנה
      </label>
      <FormField
        label="הערות (לא חובה)"
        as="textarea"
        maxLength={1000}
        value={form.notes}
        onChange={(e) => set({ notes: e.target.value })}
        placeholder="רעיון למתנה, שם מסעדה..."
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
          onClick={() => window.confirm('למחוק את האירוע?') && remove.run()}
        >
          מחיקת האירוע
        </button>
      )}
    </form>
  );
}
