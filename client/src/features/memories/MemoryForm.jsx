import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { memoriesApi } from '../../api/memories.api.js';
import { trashApi } from '../../api/trash.api.js';
import { MOODS } from '../../constants/ideas.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useChanged, useDirtyGuard } from '../../hooks/useDirtyGuard.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import { toIsoDate } from '../../utils/dates.js';
import ChoiceChips from '../../components/common/ChoiceChips.jsx';
import FormField from '../../components/common/FormField.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import ShareToCoupleButton from '../spaces/ShareToCoupleButton.jsx';
import ShareWithCoupleField from '../spaces/ShareWithCoupleField.jsx';
import PhotoField from '../photos/PhotoField.jsx';
import { usePhotoField } from '../photos/usePhotoField.js';
import { usePlaceOf } from '../photos/usePlaceOf.js';
import VisibilityPicker from '../social/VisibilityPicker.jsx';

const MOOD_OPTIONS = MOODS.map((m) => ({ value: m, label: m }));

/** A new memory can come filled in: `title`, `date`, the `eventId` it tells about, and `shareWithCouple`. */
export default function MemoryForm({ memory = {}, onDone }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const confirm = useConfirm();
  const { currentSpace, isPrivate, isSharedItem, spaceIdForNew } = useSpace();
  const isEdit = Boolean(memory.id);
  // Where its photos wait until it's saved. The server moves them along if it's shared on the way.
  const [photosSpaceId] = useState(memory.spaceId ?? currentSpace.id);
  const photoField = usePhotoField(memory.photos, photosSpaceId);
  const photoPlace = usePlaceOf(photoField.photos, photosSpaceId);
  const [shareWithCouple, setShareWithCouple] = useState(memory.shareWithCouple ?? false);
  // Changes right away (it's its own action), not with "שמירה".
  const [visibility, setVisibility] = useState(memory.visibility ?? 'private');
  const [form, setForm] = useState({
    title: memory.title ?? '',
    date: memory.date ?? null, // null: not chosen yet
    mood: memory.mood ?? MOODS[0],
    text: memory.text ?? '',
    place: memory.place ?? '',
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const formChanged = useChanged(form);
  useDirtyGuard(formChanged || photoField.changed);
  // Until a date is chosen: the day the first photo was taken, or today.
  const date = form.date ?? photoField.photos.find((p) => p.takenOn)?.takenOn ?? toIsoDate();

  const save = useSubmit(async () => {
    const data = { ...form, date, photoIds: photoField.photoIds };
    if (isEdit) {
      await memoriesApi.update(memory.spaceId, memory.id, data);
    } else {
      await memoriesApi.create(spaceIdForNew(shareWithCouple), { ...data, eventId: memory.eventId });
    }
    photoField.keep();
    onDone(shareWithCouple ? 'החוויה נשמרה ושותפה ביומן הזוגי' : 'החוויה נשמרה');
  });
  const remove = useSubmit(async () => {
    await memoriesApi.remove(memory.spaceId, memory.id);
    // Deleted from its own page: there's nothing left to show there.
    if (pathname === `/memories/${memory.id}`) navigate('/memories', { replace: true });
    onDone('החוויה עברה לסל המחזור', () => trashApi.restore('memories', memory));
  });

  // From the personal journal it's easy to miss that a shared item is the partner's too.
  const deleteQuestion = {
    title: 'להעביר לסל המחזור?',
    body: `${isPrivate && isSharedItem(memory) ? 'החוויה תימחק גם מהיומן הזוגי. ' : ''}אפשר לשחזר במשך 30 יום.`,
    confirmLabel: 'מחיקה',
    tone: 'danger',
  };

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        save.run();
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
      {isEdit && (
        <div className="share-world">
          <span className="share-world-label">מי רואה את החוויה:</span>
          <VisibilityPicker memory={{ ...memory, visibility }} onChange={setVisibility} />
          {visibility !== 'private' && (
            <Link to={`/m/${memory.id}`} className="link-btn" onClick={() => onDone()}>
              לדף החוויה
            </Link>
          )}
        </div>
      )}
      <ErrorMessage error={save.error || remove.error} />
      <button className="btn block" disabled={save.pending || photoField.uploading}>
        {photoField.uploading ? 'מעלה תמונות…' : save.pending ? 'שומר...' : 'שמירה'}
      </button>
      <ShareToCoupleButton item={memory} api={memoriesApi} onDone={onDone} />
      {isEdit && (
        <button
          type="button"
          className="btn danger quiet block"
          disabled={remove.pending}
          onClick={async () => (await confirm(deleteQuestion)) && remove.run()}
        >
          מחיקה
        </button>
      )}
    </form>
  );
}
