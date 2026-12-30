import { useId, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { memoriesApi } from '../../api/memories.api.js';
import { mediaApi } from '../../api/media.api.js';
import { photosApi } from '../../api/photos.api.js';
import { MOODS } from '../../constants/ideas.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useDirtyGuard } from '../../hooks/useDirtyGuard.js';
import { formatDate, toIsoDate } from '../../utils/dates.js';
import { newUuid } from '../../utils/uuid.js';
import ChoiceChips from '../../components/common/ChoiceChips.jsx';
import FormField from '../../components/common/FormField.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import EditConflict from '../edits/EditConflict.jsx';
import { useConcurrentEdit } from '../edits/useConcurrentEdit.js';
import ShareToCoupleButton from '../spaces/ShareToCoupleButton.jsx';
import ShareWithCoupleField from '../spaces/ShareWithCoupleField.jsx';
import MediaField from '../media/MediaField.jsx';
import PhotoField from '../photos/PhotoField.jsx';
import { usePlaceOf } from '../photos/usePlaceOf.js';
import { useMoveToTrash } from '../trash/useMoveToTrash.js';
import DraftNotice from './DraftNotice.jsx';
import MemoryAudience from './MemoryAudience.jsx';
import { memoryDrafts } from './memoryDrafts.js';
import SavingState from './SavingState.jsx';
import WritingPrompt from './WritingPrompt.jsx';
import { useAttachments, useFinishRecording } from './useAttachments.js';
import { useMemoryDraft } from './useMemoryDraft.js';
import { useSaveOnceOnline } from './useSaveOnceOnline.js';
import { LIMITS } from '../../constants/limits.js';
import { afterTopDialog } from '../../hooks/dialogHistory.js';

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

const AHEAD = {
  body: 'חוויה היא משהו שכבר היה. מה שעוד יהיה אפשר להוסיף כאירוע, והוא יופיע בלוח השנה.',
  confirmLabel: 'לשמור ככה',
  cancelLabel: 'לתקן את התאריך',
};

const idsOf = (items) => (items ?? []).map(({ id }) => ({ id }));

const isDifferent = (one, other) => JSON.stringify(one) !== JSON.stringify(other);

/**
 * Writing a memory, or editing one. A new one can come filled in: `title`, `date`, the `eventId` it tells about,
 * `shareWithCouple`, or a `draft` to go on with. What was left in the middle is kept on the device (memoryDrafts).
 */
export default function MemoryForm({ memory = {}, onDone }) {
  const { user } = useAuth();
  const { currentSpace, isGone } = useSpace();
  const confirm = useConfirm();
  const [start, setStart] = useState(() => ({
    ...memoryDrafts.startOf(user.id, currentSpace.id, memory, isGone),
    round: 0,
  }));
  const startWith = (next) => setStart((now) => ({ draft: null, offered: null, ...next, round: now.round + 1 }));

  /** Erases a draft, with what was uploaded only for it. */
  const drop = async (draft, confirmLabel) => {
    const yes = await confirm({
      title: 'למחוק את הטיוטה?',
      body: 'היא שמורה רק במכשיר הזה, ואי אפשר יהיה לשחזר אותה.',
      confirmLabel,
      tone: 'danger',
    });
    if (!yes) return;
    memoryDrafts.remove(user.id, draft.key);
    for (const [api, kept] of [
      [photosApi, draft.photos],
      [mediaApi, draft.media],
    ])
      for (const item of kept?.list.filter(({ isNew }) => isNew) ?? [])
        api.remove(item.spaceId, item.id).catch(() => {});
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

/** As many as a memory's words may hold: from near it, a count shows how many are left, so nothing is cut without a word. */
const MAX_WORDS_TEXT = LIMITS.memoryText;
const COUNT_FROM = 4500;

/** A memory's words, with an idea to write from while they're empty. */
function MemoryWords({ value, onChange }) {
  const promptId = useId();
  const countId = useId();
  const near = value.length >= COUNT_FROM;
  let describedBy = near ? countId : undefined;
  if (!value) describedBy = promptId;
  return (
    <>
      <FormField
        label="כמה מילים לזכור"
        as="textarea"
        maxLength={MAX_WORDS_TEXT}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={describedBy}
      />
      {!value && <WritingPrompt id={promptId} />}
      {near && (
        <p id={countId} className={value.length >= MAX_WORDS_TEXT ? 'field-count full' : 'field-count'}>
          {value.length >= MAX_WORDS_TEXT
            ? `הגעתם ל־${MAX_WORDS_TEXT.toLocaleString('he-IL')} תווים, יותר מזה לא נכנס`
            : `נשארו ${(MAX_WORDS_TEXT - value.length).toLocaleString('he-IL')} תווים`}
        </p>
      )}
    </>
  );
}

/** "שמירה", or what is still on its way before it can be pressed. */
function SaveButton({ files, finishing, save }) {
  const { uploading, progress } = files.photos;
  const restLabel = save.waiting ? 'לנסות לשמור עכשיו' : 'שמירה';
  const label = save.pending ? 'שומר ביומן...' : restLabel;
  const recordingLabel = finishing.active ? 'שומר את ההקלטה...' : label;
  return (
    <button className="btn block" disabled={save.pending || finishing.active || files.uploading}>
      {uploading ? `מעלה תמונות: ${progress.done} מתוך ${progress.total}` : recordingLabel}
    </button>
  );
}

/** For a memory that is in the journal already: between my journal and ours, and to the trash. */
function MemoryActions({ memory, unsaved, trash, onDone, onTakenBack }) {
  if (!memory.id) return null;
  return (
    <>
      <ShareToCoupleButton item={memory} api={memoriesApi} {...{ unsaved, onDone, onTakenBack }} />
      <button type="button" className="btn danger quiet block" disabled={trash.pending} onClick={trash.ask}>
        מחיקה
      </button>
    </>
  );
}

/**
 * Leaves the memory's own page, when that is where the form was opened: there's nothing left to show there. The page
 * changes as the form's dialog goes (dialogHistory.js), not before it.
 */
function useLeavePage(memory) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return () => {
    if (pathname === `/memories/${memory.id}`) afterTopDialog(() => navigate('/memories', { replace: true }));
  };
}

/** `draftKey`: of a new memory, also its `clientKey`. `draft`: what to go on with, or null. */
function MemoryEditor({ memory, draftKey, draft, notice, onDone }) {
  const leavePage = useLeavePage(memory);
  const confirm = useConfirm();
  const { user } = useAuth();
  const { currentSpace, isShared, spaceIdForNew } = useSpace();
  const isEdit = Boolean(memory.id);
  // Where its photos wait until it's saved. The server moves them along if it's shared on the way.
  const [photosSpaceId] = useState(memory.spaceId ?? currentSpace.id);
  const files = useAttachments(memory, photosSpaceId, draft);
  const photoPlace = usePlaceOf(files.photos.photos, photosSpaceId);
  const [shareWithCouple, setShareWithCouple] = useState(draft?.shareWithCouple ?? memory.shareWithCouple ?? false);
  const [form, setForm] = useState(() => draft?.form ?? formOf(memory));
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const edit = useConcurrentEdit({
    // The journal it's in now: it may have been shared since the draft was written
    item: draft?.base ? { ...draft.base, spaceId: memory.spaceId } : memory,
    formOf,
    fields: FIELDS,
    form,
    setForm,
    attached: files.shared,
  });
  // Until a date is chosen: the day the first photo was taken, or today.
  const date = form.date ?? files.photos.photos.find((p) => p.takenOn)?.takenOn ?? toIsoDate();

  const isDirty = isDifferent(form, formOf(memory)) || files.changed;
  const { id, spaceId, revision, photos, media } = edit.base;
  const kept = useMemoryDraft(
    user.id,
    {
      key: draftKey,
      spaceId: currentSpace.id,
      eventId: memory.eventId ?? draft?.eventId,
      form,
      shareWithCouple,
      photos: files.photos.toKeep,
      media: files.media.toKeep,
      base: { ...formOf(edit.base), id, spaceId, revision, photos: idsOf(photos), media: idsOf(media) },
    },
    isDirty,
  );
  const forgetDraft = () => memoryDrafts.remove(user.id, draftKey);
  useDirtyGuard(isDirty, () => {
    forgetDraft();
    files.leave();
  });

  const save = useSaveOnceOnline(async () => {
    const data = { ...form, date, ...files.toSend(Boolean(id)) };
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
  /** Never leaves photos or recordings out without saying so, and asks about a day that hasn't come (a year mistyped). */
  const submit = async () => {
    const isAhead = date > toIsoDate() && date !== memory.date;
    if (isAhead && !(await confirm({ ...AHEAD, title: `${formatDate(date)} עוד לא הגיע. לשמור ככה?` }))) return;
    const yes =
      !files.missing ||
      (await confirm({
        title: `${files.missing}. לשמור בלי זה?`,
        body: 'החוויה תישמר עם מה שכן עלה. את השאר אפשר לצרף אחר כך.',
        confirmLabel: 'לשמור בלי זה',
        cancelLabel: 'לחזור לטופס',
      }));
    if (yes) save.run();
  };
  const finishing = useFinishRecording(files, submit);
  const trash = useMoveToTrash({
    kind: 'memories',
    item: memory,
    async remove() {
      await memoriesApi.remove(memory.spaceId, memory.id);
      forgetDraft();
      leavePage();
    },
    sharedWarning: 'החוויה תימחק גם מהיומן הזוגי.',
    message: 'החוויה עברה לסל המחזור',
    onDone,
  });

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        finishing.submit();
      }}
    >
      {notice}
      <PhotoField field={files.photos} />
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
      <MediaField field={files.media} recorder={files.recorder} />
      {!isEdit && <ShareWithCoupleField checked={shareWithCouple} onChange={setShareWithCouple} />}
      {isEdit && <MemoryAudience memory={memory} onLeave={onDone} />}
      <EditConflict edit={edit} />
      <ErrorMessage error={save.error || trash.error} />
      <SaveButton files={files} finishing={finishing} save={save} />
      <SavingState draft={kept} waiting={save.waiting} />
      <MemoryActions {...{ memory, unsaved: isDirty, trash, onDone }} onTakenBack={isShared ? leavePage : undefined} />
    </form>
  );
}
