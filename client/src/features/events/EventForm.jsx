import { eventsApi } from '../../api/events.api.js';
import { EVENT_TYPES } from '../../constants/eventTypes.js';
import Icon from '../../components/common/Icon.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useDirtyGuard } from '../../hooks/useDirtyGuard.js';
import { useKept } from '../../hooks/useKept.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import ChoiceChips from '../../components/common/ChoiceChips.jsx';
import FormField from '../../components/common/FormField.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import { formatDate, movedTo, spanLabel } from '../../utils/dates.js';
import { newUuid } from '../../utils/uuid.js';
import EditConflict from '../edits/EditConflict.jsx';
import { useConcurrentEdit } from '../edits/useConcurrentEdit.js';
import DraftNotice from '../memories/DraftNotice.jsx';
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

/** When it is, in words, with how it returns. */
const dates = (form) =>
  form.endDate && !form.yearly && !form.repeat
    ? spanLabel(form.date, form.endDate, { year: true })
    : `${formatDate(form.date)}${returns(form)}`;

/** What a partner's edit may change too (useConcurrentEdit). */
const FIELDS = [
  { label: 'סוג האירוע', keys: ['type'], show: (form) => EVENT_TYPES[form.type].label },
  { label: 'שם האירוע', keys: ['title'], show: (form) => form.title },
  {
    label: 'התאריך',
    keys: ['date', 'endDate', 'yearly', 'calendar', 'afterSunset', 'repeat', 'repeatUntil'],
    show: dates,
  },
  { label: 'השעה', keys: ['time'], show: (form) => form.time ?? 'בלי שעה' },
  { label: 'הערות', keys: ['notes'], show: (form) => form.notes },
];

function formOf({ type = 'other', ...event }) {
  return {
    type,
    title: event.title ?? '',
    date: event.date ?? '',
    time: event.time ?? null,
    endDate: event.endDate ?? null,
    yearly: event.yearly ?? EVENT_TYPES[type].yearly,
    calendar: event.calendar ?? 'gregorian',
    afterSunset: event.afterSunset ?? false,
    repeat: event.repeat ?? null,
    repeatUntil: event.repeatUntil ?? null,
    notes: event.notes ?? '',
  };
}

/**
 * The event's form as it's written, kept on this device (useKept), with the version it was opened on. A new one that
 * comes with a name (from the chat) starts with that instead; one opened on a day of the calendar goes on, on that day.
 */
function useEventForm(event, spaceId) {
  const isNamed = !event.id && Boolean(event.title);
  const onItsDay = (form) => (!event.id && event.date ? { ...form, ...movedTo(event.date, form) } : form);
  const kept = useKept(
    isNamed ? null : `event:${event.id ?? `${spaceId}:${event.type ?? ''}`}`,
    {
      form: formOf(event),
      shareWithCouple: false,
      clientKey: newUuid(),
      base: event.id ? { ...formOf(event), id: event.id, revision: event.revision } : null,
    },
    {
      // What a form kept by an earlier version of the app didn't have yet is as it is in the event, and not erased
      adapt: ({ form, base, ...value }) => ({
        ...value,
        form: onItsDay({ ...formOf(event), ...form }),
        base: base && { ...formOf(event), ...base },
      }),
    },
  );
  const setForm = (next) => kept.set((now) => ({ ...now, form: typeof next === 'function' ? next(now.form) : next }));
  const setShareWithCouple = (shareWithCouple) => kept.set((now) => ({ ...now, shareWithCouple }));
  return { ...kept.value, kept, setForm, setShareWithCouple };
}

/** Create or edit an event. `event` may be an existing event or a preset like { type: 'date' }. */
export default function EventForm({ event = {}, onDone }) {
  const { user } = useAuth();
  const { currentSpace, partner, spaceIdForNew } = useSpace();
  const partnerName = partner?.name ?? user?.partnerName;
  const isEdit = Boolean(event.id);
  const { form, setForm, shareWithCouple, setShareWithCouple, clientKey, base, kept } = useEventForm(
    event,
    currentSpace.id,
  );
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const edit = useConcurrentEdit({ item: base ?? event, formOf, fields: FIELDS, form, setForm });
  useDirtyGuard(kept.changed, kept.forget);

  const save = useSubmit(async () => {
    if (isEdit) {
      const send = (revision) => eventsApi.update(event.spaceId, event.id, { ...form, revision });
      if (!(await edit.save(send))) return;
    } else {
      await eventsApi.create(spaceIdForNew(shareWithCouple), { ...form, clientKey });
    }
    kept.forget();
    onDone(shareWithCouple ? 'נשמר ושותף ביומן הזוגי' : 'נשמר');
  });
  const trash = useMoveToTrash({
    kind: 'events',
    item: event,
    remove: () => eventsApi.remove(event.spaceId, event.id).then(kept.forget),
    sharedWarning: 'האירוע יימחק גם מהיומן הזוגי.',
    seriesWarning: event.repeat && !event.yearly ? 'זה אירוע שחוזר, וכל החזרות שלו יימחקו יחד. ' : '',
    message: 'האירוע עבר לסל המחזור',
    onDone,
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    save.run();
  };

  return (
    <form className="form" onSubmit={handleSubmit}>
      <DraftNotice draft={kept.keptAt && { savedAt: kept.keptAt }} onStartOver={kept.startOver} />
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
      <ShareToCoupleButton item={event} api={eventsApi} unsaved={kept.changed} onDone={onDone} />
      {isEdit && (
        <button type="button" className="btn danger quiet block" disabled={trash.pending} onClick={trash.ask}>
          מחיקת האירוע
        </button>
      )}
    </form>
  );
}
