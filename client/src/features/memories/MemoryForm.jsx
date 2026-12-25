import { useId, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { memoriesApi } from '../../api/memories.api.js';
import { photosApi } from '../../api/photos.api.js';
import { MOODS } from '../../constants/ideas.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useDirtyGuard } from '../../hooks/useDirtyGuard.js';
import { formatDate, toIsoDate } from '../../utils/dates.js';
import { newUuid } from '../../utils/uuid.js';
import { countLabel } from '../../utils/text.js';
import ChoiceChips from '../../components/common/ChoiceChips.jsx';
import FormField from '../../components/common/FormField.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import EditConflict from '../edits/EditConflict.jsx';
import { useConcurrentEdit } from '../edits/useConcurrentEdit.js';
import ShareToCoupleButton from '../spaces/ShareToCoupleButton.jsx';
import ShareWithCoupleField from '../spaces/ShareWithCoupleField.jsx';
import MediaField from '../media/MediaField.jsx';
import { useMediaField } from '../media/useMediaField.js';
import PhotoField from '../photos/PhotoField.jsx';
import { usePhotoField } from '../photos/usePhotoField.js';
import { usePlaceOf } from '../photos/usePlaceOf.js';
import { useMoveToTrash } from '../trash/useMoveToTrash.js';
import DraftNotice from './DraftNotice.jsx';
import MemoryAudience from './MemoryAudience.jsx';
import { memoryDrafts } from './memoryDrafts.js';
import SavingState from './SavingState.jsx';
import WritingPrompt from './WritingPrompt.jsx';
import { useMemoryDraft } from './useMemoryDraft.js';
import { useSaveOnceOnline } from './useSaveOnceOnline.js';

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

const isDifferent = (one, other) => JSON.stringify(one) !== JSON.stringify(other);

/**
 * Writing a memory, or editing one. A new one can come filled in: `title`, `date`, the `eventId` it tells about,
 * `shareWithCouple`, or a `draft` to go on with. What was left in the middle is kept on the device (memoryDrafts).
 */
export default function MemoryForm({ memory = {}, onDone }) {
  const { user } = useAuth();
  const { currentSpace } = useSpace();
  const confirm = useConfirm();
  const [start, setStart] = useState(() => ({ ...memoryDrafts.startOf(user.id, currentSpace.id, memory), round: 0 }));
  const startWith = (next) => setStart((now) => ({ draft: null, offered: null, ...next, round: now.round + 1 }));

  /** Erases a draft, with the photos that were uploaded only for it. */
  const drop = async (draft, confirmLabel) => {
    const yes = await confirm({
      title: 'למחוק את הטיוטה?',
      body: 'היא שמורה רק במכשיר הזה, ואי אפשר יהיה לשחזר אותה.',
      confirmLabel,
      tone: 'danger',
    });
    if (!yes) return;
    memoryDrafts.remove(user.id, draft.key);
    const uploaded = draft.photos.list.filter((photo) => photo.isNew);
    for (const photo of uploaded) photosApi.remove(photo.spaceId, photo.id).catch(() => {});
    if (draft === start.draft) startWith({ key: memory.id ?? newUuid() });
    else setStart((now) => ({ ...now, offered: null }));
  };

  return (
    <MemoryEditor
      key={start.round}
      memory={memory}
      draftKey={start.key}
      draft={start.draft}
      notice={
        <DraftNotice
          draft={start.draft}
          offered={start.offered}
          onStartOver={() => drop(start.draft, 'למחוק ולהתחיל מחדש')}
          onContinue={() => startWith({ key: start.offered.key, draft: start.offered })}
          onDrop={() => drop(start.offered, 'למחוק')}
        />
      }
      onDone={onDone}
    />
  );
}

/** A memory's words, with an idea to write from while they're empty. */
function MemoryWords({ value, onChange }) {
  const promptId = useId();
  return (
    <>
      <FormField
        label="כמה מילים לזכור"
        as="textarea"
        maxLength={5000}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={value ? undefined : promptId}
      />
      {!value && <WritingPrompt id={promptId} />}
    </>
  );
}

/** `draftKey`: of a new memory, also its `clientKey`. `draft`: what to go on with, or null. */
function MemoryEditor({ memory, draftKey, draft, notice, onDone }) {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { currentSpace, spaceIdForNew } = useSpace();
  const isEdit = Boolean(memory.id);
  // Where its photos wait until it's saved. The server moves them along if it's shared on the way.
  const [photosSpaceId] = useState(memory.spaceId ?? currentSpace.id);
  const photoField = usePhotoField(memory.photos, photosSpaceId, draft?.photos);
  const photoPlace = usePlaceOf(photoField.photos, photosSpaceId);
  const mediaField = useMediaField(memory.media, photosSpaceId);
  const [shareWithCouple, setShareWithCouple] = useState(draft?.shareWithCouple ?? memory.shareWithCouple ?? false);
  const [form, setForm] = useState(() => draft?.form ?? formOf(memory));
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const edit = useConcurrentEdit({ item: draft?.base ?? memory, formOf, fields: FIELDS, form, setForm, photoField });
  // Until a date is chosen: the day the first photo was taken, or today.
  const date = form.date ?? photoField.photos.find((p) => p.takenOn)?.takenOn ?? toIsoDate();

  const isDirty = isDifferent(form, formOf(memory)) || [photoField, mediaField].some((field) => field.changed);
  const { id, spaceId, revision, photos } = edit.base;
  const kept = useMemoryDraft(
    user.id,
    {
      key: draftKey,
      spaceId: currentSpace.id,
      eventId: memory.eventId ?? draft?.eventId,
      form,
      shareWithCouple,
      photos: photoField.toKeep,
      base: { ...formOf(edit.base), id, spaceId, revision, photos: (photos ?? []).map((photo) => ({ id: photo.id })) },
    },
    isDirty,
  );
  const forgetDraft = () => memoryDrafts.remove(user.id, draftKey);
  useDirtyGuard(isDirty, () => {
    forgetDraft();
    photoField.leave();
  });

  const save = useSaveOnceOnline(async () => {
    const data = { ...form, date, photoIds: photoField.photoIds, ...mediaField.toSend(Boolean(id)) };
    const isSaved = await edit.save((baseRevision) =>
      id
        ? memoriesApi.update(spaceId, id, { ...data, revision: baseRevision })
        : memoriesApi.create(spaceIdForNew(shareWithCouple), {
            ...data,
            eventId: memory.eventId ?? draft?.eventId,
            clientKey: draftKey,
          }),
    );
    if (!isSaved) return;
    forgetDraft();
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
      forgetDraft();
      // Deleted from its own page: there's nothing left to show there.
      if (pathname === `/memories/${memory.id}`) navigate('/memories', { replace: true });
    },
    sharedWarning: 'החוויה תימחק גם מהיומן הזוגי.',
    message: 'החוויה עברה לסל המחזור',
    onDone,
  });

  const restLabel = save.waiting ? 'לנסות לשמור עכשיו' : 'שמירה';
  const saveLabel = save.pending ? 'שומר ביומן...' : restLabel;

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {notice}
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
      <MemoryWords value={form.text} onChange={(text) => set({ text })} />
      <MediaField field={mediaField} />
      {!isEdit && <ShareWithCoupleField checked={shareWithCouple} onChange={setShareWithCouple} />}
      {isEdit && <MemoryAudience memory={memory} onLeave={onDone} />}
      <EditConflict edit={edit} />
      <ErrorMessage error={save.error || trash.error} />
      <button className="btn block" disabled={save.pending || [photoField, mediaField].some((f) => f.uploading)}>
        {photoField.uploading
          ? `מעלה תמונות: ${photoField.progress.done} מתוך ${photoField.progress.total}`
          : saveLabel}
      </button>
      <SavingState draft={kept} waiting={save.waiting} />
      <ShareToCoupleButton item={memory} api={memoriesApi} onDone={onDone} />
      {isEdit && (
        <button type="button" className="btn danger quiet block" disabled={trash.pending} onClick={trash.ask}>
          מחיקה
        </button>
      )}
    </form>
  );
}
