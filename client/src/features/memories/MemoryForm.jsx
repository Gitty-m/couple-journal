import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { memoriesApi } from '../../api/memories.api.js';
import { MOODS } from '../../constants/ideas.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useChanged, useDirtyGuard } from '../../hooks/useDirtyGuard.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import { formatDate, toIsoDate } from '../../utils/dates.js';
import { countLabel } from '../../utils/text.js';
import ChoiceChips from '../../components/common/ChoiceChips.jsx';
import FormField from '../../components/common/FormField.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import EditConflict from '../edits/EditConflict.jsx';
import { useConcurrentEdit } from '../edits/useConcurrentEdit.js';
import ShareToCoupleButton from '../spaces/ShareToCoupleButton.jsx';
import ShareWithCoupleField from '../spaces/ShareWithCoupleField.jsx';
import PhotoField from '../photos/PhotoField.jsx';
import { usePhotoField } from '../photos/usePhotoField.js';
import { usePlaceOf } from '../photos/usePlaceOf.js';
import { useMoveToTrash } from '../trash/useMoveToTrash.js';
import MemoryAudience from './MemoryAudience.jsx';

const MOOD_OPTIONS = MOODS.map((m) => ({ value: m, label: m }));

/** What a partner's edit may change too (useConcurrentEdit). */
const FIELDS = [
  { label: 'מה עשיתם', keys: ['title'], show: (form) => form.title },
  { label: 'התאריך', keys: ['date'], show: (form) => formatDate(form.date) },
  { label: 'המקום', keys: ['place'], show: (form) => form.place },
  { label: 'איך היה', keys: ['mood'], show: (form) => form.mood },
  { label: 'הטקסט', keys: ['text'], show: (form) => form.text },
];

function formOf(memory) {
  return {
    title: memory.title ?? '',
    date: memory.date ?? null, // null: not chosen yet
    mood: memory.mood ?? MOODS[0],
    text: memory.text ?? '',
    place: memory.place ?? '',
  };
}

/** A new memory can come filled in: `title`, `date`, the `eventId` it tells about, and `shareWithCouple`. */
export default function MemoryForm({ memory = {}, onDone }) {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { pathname } = useLocation();
  const { currentSpace, spaceIdForNew } = useSpace();
  const isEdit = Boolean(memory.id);
  // Where its photos wait until it's saved. The server moves them along if it's shared on the way.
  const [photosSpaceId] = useState(memory.spaceId ?? currentSpace.id);
  const photoField = usePhotoField(memory.photos, photosSpaceId);
  const photoPlace = usePlaceOf(photoField.photos, photosSpaceId);
  const [shareWithCouple, setShareWithCouple] = useState(memory.shareWithCouple ?? false);
  const [form, setForm] = useState(() => formOf(memory));
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const formChanged = useChanged(form);
  const edit = useConcurrentEdit({ item: memory, formOf, fields: FIELDS, form, setForm, photoField });
  useDirtyGuard(formChanged || photoField.changed);
  // Until a date is chosen: the day the first photo was taken, or today.
  const date = form.date ?? photoField.photos.find((p) => p.takenOn)?.takenOn ?? toIsoDate();

  const save = useSubmit(async () => {
    const data = { ...form, date, photoIds: photoField.photoIds };
    if (isEdit) {
      const send = (revision) => memoriesApi.update(memory.spaceId, memory.id, { ...data, revision });
      if (!(await edit.save(send))) return;
    } else {
      await memoriesApi.create(spaceIdForNew(shareWithCouple), { ...data, eventId: memory.eventId });
    }
    photoField.keep();
    onDone(shareWithCouple ? 'החוויה נשמרה ושותפה ביומן הזוגי' : 'החוויה נשמרה');
  });
  /** Never leaves photos out without saying so. */
  const submit = async () => {
    const missing = photoField.failed.length;
    const yes =
      missing === 0 ||
      (await confirm({
        title: `${countLabel(missing, 'תמונה אחת לא עלתה', 'תמונות לא עלו')}. לשמור בלי זה?`,
        body: 'החוויה תישמר עם מה שכן עלה. את השאר אפשר לצרף אחר כך.',
        confirmLabel: 'לשמור בלי זה',
        cancelLabel: 'לחזור לטופס',
      }));
    if (yes) save.run();
  };
  const trash = useMoveToTrash({
    kind: 'memories',
    item: memory,
    async remove() {
      await memoriesApi.remove(memory.spaceId, memory.id);
      // Deleted from its own page: there's nothing left to show there.
      if (pathname === `/memories/${memory.id}`) navigate('/memories', { replace: true });
    },
    sharedWarning: 'החוויה תימחק גם מהיומן הזוגי.',
    message: 'החוויה עברה לסל המחזור',
    onDone,
  });

  const saveLabel = save.pending ? 'שומר...' : 'שמירה';

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <PhotoField field={photoField} />
      <FormField
        label="מה עשיתם?"
        required
        maxLength={120}
        value={form.title}
        onChange={(e) => set({ title: e.target.value })}
        placeholder="למשל: שקיעה בחוף בית ינאי"
      />
      <FormField label="מתי?" type="date" required value={date} onChange={(e) => set({ date: e.target.value })} />
      <FormField label="איפה?" maxLength={120} value={form.place} onChange={(e) => set({ place: e.target.value })} />
      {photoPlace && !form.place && (
        <p className="muted hint">
          צולם ב{photoPlace}.{' '}
          <button type="button" className="link-btn" onClick={() => set({ place: photoPlace })}>
            להשתמש
          </button>
        </p>
      )}
      <ChoiceChips
        name="mood"
        label="איך היה?"
        options={MOOD_OPTIONS}
        value={form.mood}
        onChange={(mood) => set({ mood })}
      />
      <FormField
        label="כמה מילים לזכור"
        as="textarea"
        maxLength={5000}
        value={form.text}
        onChange={(e) => set({ text: e.target.value })}
      />
      {!isEdit && <ShareWithCoupleField checked={shareWithCouple} onChange={setShareWithCouple} />}
      {isEdit && <MemoryAudience memory={memory} onLeave={onDone} />}
      <EditConflict edit={edit} />
      <ErrorMessage error={save.error || trash.error} />
      <button className="btn block" disabled={save.pending || photoField.uploading}>
        {photoField.uploading
          ? `מעלה תמונות: ${photoField.progress.done} מתוך ${photoField.progress.total}`
          : saveLabel}
      </button>
      <ShareToCoupleButton item={memory} api={memoriesApi} onDone={onDone} />
      {isEdit && (
        <button type="button" className="btn danger quiet block" disabled={trash.pending} onClick={trash.ask}>
          מחיקה
        </button>
      )}
    </form>
  );
}
