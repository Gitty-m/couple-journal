import { useState } from 'react';
import { eventsApi } from '../../api/events.api.js';
import { EVENT_TYPES } from '../../constants/eventTypes.js';
import Icon from '../../components/common/Icon.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useChanged, useDirtyGuard } from '../../hooks/useDirtyGuard.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import ChoiceChips from '../../components/common/ChoiceChips.jsx';
import FormField from '../../components/common/FormField.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import ShareToCoupleButton from '../spaces/ShareToCoupleButton.jsx';
import ShareWithCoupleField from '../spaces/ShareWithCoupleField.jsx';
import { useMoveToTrash } from '../trash/useMoveToTrash.js';
import EventDateFields from './EventDateFields.jsx';

const TYPE_OPTIONS = Object.entries(EVENT_TYPES).map(([value, t]) => ({
  value,
  label: (
    <>
      <Icon name={t.icon} size={15} />
      {t.label}
    </>
  ),
}));

function formOf({ type = 'anniversary', ...event }) {
  return {
    type,
    title: event.title ?? '',
    date: event.date ?? '',
    yearly: event.yearly ?? EVENT_TYPES[type].yearly,
    calendar: event.calendar ?? 'gregorian',
    afterSunset: event.afterSunset ?? false,
    notes: event.notes ?? '',
  };
}

/** Create or edit an event. `event` may be an existing event or a preset like { type: 'date' }. */
export default function EventForm({ event = {}, onDone }) {
  const { user } = useAuth();
  const { partner, spaceIdForNew } = useSpace();
  const partnerName = partner?.name ?? user?.partnerName;
  const isEdit = Boolean(event.id);
  const [shareWithCouple, setShareWithCouple] = useState(false);

  const [form, setForm] = useState(() => formOf(event));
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
  const trash = useMoveToTrash({
    kind: 'events',
    item: event,
    remove: () => eventsApi.remove(event.spaceId, event.id),
    sharedWarning: 'האירוע יימחק גם מהיומן הזוגי.',
    message: 'האירוע עבר לסל המחזור',
    onDone,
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
        placeholder={partnerName ? `למשל: יום ההולדת של ${partnerName}` : 'למשל: יום הנישואין שלנו'}
      />
      <EventDateFields form={form} set={set} alreadyHebrew={event.calendar === 'hebrew'} />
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
      <ErrorMessage error={save.error || trash.error} />
      <button className="btn block" disabled={save.pending}>
        {save.pending ? 'שומר...' : 'שמירה'}
      </button>
      <ShareToCoupleButton item={event} api={eventsApi} onDone={onDone} />
      {isEdit && (
        <button type="button" className="btn danger quiet block" disabled={trash.pending} onClick={trash.ask}>
          מחיקת האירוע
        </button>
      )}
    </form>
  );
}
