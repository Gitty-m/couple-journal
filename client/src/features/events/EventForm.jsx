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
import { formatDate } from '../../utils/dates.js';
import EditConflict from '../edits/EditConflict.jsx';
import { useConcurrentEdit } from '../edits/useConcurrentEdit.js';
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

/** How an event returns, in words. */
const returns = ({ yearly, calendar, repeat, repeatUntil }) => {
  if (repeat && !yearly)
    return `, ${repeat === 'weekly' ? 'כל שבוע' : 'כל חודש'}${repeatUntil ? ` עד ${formatDate(repeatUntil)}` : ''}`;
  if (!yearly) return '';
  return calendar === 'hebrew' ? ', כל שנה לפי התאריך העברי' : ', כל שנה';
};

/** What a partner's edit may change too (useConcurrentEdit). */
const FIELDS = [
  { label: 'סוג האירוע', keys: ['type'], show: (form) => EVENT_TYPES[form.type].label },
  { label: 'שם האירוע', keys: ['title'], show: (form) => form.title },
  {
    label: 'התאריך',
    keys: ['date', 'yearly', 'calendar', 'afterSunset', 'repeat', 'repeatUntil'],
    show: (form) => `${formatDate(form.date)}${returns(form)}`,
  },
  { label: 'הערות', keys: ['notes'], show: (form) => form.notes },
];

function formOf({ type = 'anniversary', ...event }) {
  return {
    type,
    title: event.title ?? '',
    date: event.date ?? '',
    yearly: event.yearly ?? EVENT_TYPES[type].yearly,
    calendar: event.calendar ?? 'gregorian',
    afterSunset: event.afterSunset ?? false,
    repeat: event.repeat ?? null,
    repeatUntil: event.repeatUntil ?? null,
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
  const edit = useConcurrentEdit({ item: event, formOf, fields: FIELDS, form, setForm });
  useDirtyGuard(useChanged(form));

  const save = useSubmit(async () => {
    if (isEdit) {
      const send = (revision) => eventsApi.update(event.spaceId, event.id, { ...form, revision });
      if (!(await edit.save(send))) return;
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
      <EditConflict edit={edit} />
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
