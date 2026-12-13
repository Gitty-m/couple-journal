import { useState } from 'react';
import { eventsApi } from '../../api/events.api.js';
import { trashApi } from '../../api/trash.api.js';
import { EVENT_TYPES } from '../../constants/eventTypes.js';
import Icon from '../../components/common/Icon.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useHebrewCalendar } from '../../context/HebrewCalendarContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useChanged, useDirtyGuard } from '../../hooks/useDirtyGuard.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import { parseIsoDate } from '../../utils/dates.js';
import { formatHebrew } from '../../utils/hebrewDate.js';
import ChoiceChips from '../../components/common/ChoiceChips.jsx';
import FormField from '../../components/common/FormField.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import ShareToCoupleButton from '../spaces/ShareToCoupleButton.jsx';
import ShareWithCoupleField from '../spaces/ShareWithCoupleField.jsx';

const TYPE_OPTIONS = Object.entries(EVENT_TYPES).map(([value, t]) => ({
  value,
  label: (
    <>
      <Icon name={t.icon} size={15} />
      {t.label}
    </>
  ),
}));

/** Create or edit an event. `event` may be an existing event or a preset like { type: 'date' }. */
export default function EventForm({ event = {}, onDone }) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const { showHebrew } = useHebrewCalendar();
  const { partner, isPrivate, isSharedItem, spaceIdForNew } = useSpace();
  const partnerName = partner?.name ?? user?.partnerName;
  const isEdit = Boolean(event.id);
  const initialType = event.type ?? 'anniversary';
  const [shareWithCouple, setShareWithCouple] = useState(false);

  const [form, setForm] = useState({
    type: initialType,
    title: event.title ?? '',
    date: event.date ?? '',
    yearly: event.yearly ?? EVENT_TYPES[initialType].yearly,
    notes: event.notes ?? '',
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  useDirtyGuard(useChanged(form));

  const save = useSubmit(async () => {
    if (isEdit) {
      await eventsApi.update(event.spaceId, event.id, form);
    } else {
      await eventsApi.create(spaceIdForNew(shareWithCouple), form);
    }
    onDone(shareWithCouple ? 'נשמר ושותף ביומן הזוגי' : 'נשמר');
  });
  const remove = useSubmit(async () => {
    await eventsApi.remove(event.spaceId, event.id);
    onDone('האירוע עבר לסל המחזור', () => trashApi.restore('events', event));
  });

  // From the personal journal it's easy to miss that a shared item is the partner's too.
  const deleteQuestion = {
    title: 'להעביר לסל המחזור?',
    body: `${isPrivate && isSharedItem(event) ? 'האירוע יימחק גם מהיומן הזוגי. ' : ''}אפשר לשחזר במשך 30 יום.`,
    confirmLabel: 'מחיקה',
    tone: 'danger',
  };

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
        placeholder={partnerName ? `למשל: יום ההולדת של ${partnerName}` : 'למשל: יום הנישואין שלנו'}
      />
      <FormField label="תאריך" type="date" required value={form.date} onChange={(e) => set({ date: e.target.value })} />
      {showHebrew && form.date && <p className="muted hint">{formatHebrew(parseIsoDate(form.date))}</p>}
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
      {!isEdit && (
        <ShareWithCoupleField
          checked={shareWithCouple}
          onChange={setShareWithCouple}
          suggest={EVENT_TYPES[form.type].couple}
        />
      )}
      <ErrorMessage error={save.error || remove.error} />
      <button className="btn block" disabled={save.pending}>
        {save.pending ? 'שומר...' : 'שמירה'}
      </button>
      <ShareToCoupleButton item={event} api={eventsApi} onDone={onDone} />
      {isEdit && (
        <button
          type="button"
          className="btn danger block"
          disabled={remove.pending}
          onClick={async () => (await confirm(deleteQuestion)) && remove.run()}
        >
          מחיקת האירוע
        </button>
      )}
    </form>
  );
}
