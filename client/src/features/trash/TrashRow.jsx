import { photosApi } from '../../api/photos.api.js';
import { trashApi } from '../../api/trash.api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import { eventDays, relativeDayLabel } from '../../utils/dates.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import Icon from '../../components/common/Icon.jsx';
import DateTile from '../events/DateTile.jsx';

/** A deleted memory, event or idea, or a photo, recording or video taken out of a memory (`kind`: 'memories',
 * 'events', 'ideas', 'photos' or 'media'): bring it back, or delete it for good. */
export default function TrashRow({ kind, item, onChanged }) {
  const confirm = useConfirm();
  const title =
    {
      photos: `תמונה מ״${item.memoryTitle}״`,
      media: `${item.kind === 'video' ? 'סרטון' : 'הקלטה'} מ״${item.memoryTitle}״`,
      ideas: item.text,
    }[kind] ?? item.title;
  // Words that agree with what it is: a photo or a recording (feminine), anything else
  const taken = kind === 'photos' || (kind === 'media' && item.kind !== 'video');
  const fromMemory = kind === 'photos' || kind === 'media';
  let removedWord = 'נמחק';
  if (fromMemory) removedWord = taken ? 'הוצאה' : 'הוצא';
  const isShared = useSpace().isSharedItem(item);
  const restore = useSubmit(async () => {
    await trashApi.restore(kind, item);
    onChanged('שוחזר');
  });
  const purge = useSubmit(async () => {
    await trashApi.purge(kind, item);
    onChanged('נמחק לצמיתות');
  });
  const pending = restore.pending || purge.pending;
  // Before its TRASH_DAYS days are over, only whoever wrote it (or uploaded the photo) deletes it for good.
  const { user } = useAuth();
  const canPurge = !item.createdBy || item.createdBy === user.id;

  const purgeQuestion = {
    title: fromMemory ? `למחוק לצמיתות את ה${title.split(' ')[0]}?` : `למחוק לצמיתות את "${title}"?`,
    body: isShared ? 'אי אפשר יהיה לשחזר, גם לא מהיומן של בן/בת הזוג.' : 'אי אפשר יהיה לשחזר.',
    confirmLabel: 'מחיקה לצמיתות',
    tone: 'danger',
  };

  return (
    <div className="row trash-row">
      <TrashPicture kind={kind} item={item} />
      <span className="body">
        <span className="title">{title}</span>
        <span className="sub">
          {kind === 'events' && (item.time || item.endDate) && `${eventDays(item)} · `}
          {/* In a personal journal it can only be its owner */}
          {isShared && item.deletedByName && `${removedWord} על ידי ${item.deletedByName} · `}
          {taken ? 'תימחק' : 'יימחק'} לצמיתות {relativeDayLabel(item.daysLeft)}
          {!canPurge && ` · למחוק לפני כן אפשר רק מהחשבון ש${fromMemory ? 'העלה' : 'כתב'}`}
        </span>
        <ErrorMessage error={restore.error || purge.error} />
      </span>
      <span className="trash-actions">
        <button type="button" className="btn ghost small" disabled={pending} onClick={() => restore.run()}>
          שחזור<span className="sr-only"> של {title}</span>
        </button>
        {canPurge && (
          <button
            type="button"
            className="icon-btn"
            disabled={pending}
            aria-label={`מחיקה לצמיתות של ${title}`}
            onClick={async () => (await confirm(purgeQuestion)) && purge.run()}
          >
            <Icon name="trash" size={18} />
          </button>
        )}
      </span>
    </div>
  );
}

function TrashPicture({ kind, item }) {
  if (kind === 'events') return <DateTile date={item.date} type={item.type} />;
  if (kind === 'ideas')
    return (
      <span className="badge" aria-hidden="true">
        <Icon name="lightbulb" size={20} />
      </span>
    );
  if (kind === 'media')
    return (
      <span className="badge" aria-hidden="true">
        <Icon name={item.kind === 'video' ? 'video' : 'mic'} size={20} />
      </span>
    );
  const [cover] = kind === 'photos' ? [item] : item.photos;
  if (cover) return <img className="notification-thumb" src={photosApi.fileUrl(cover, 'thumb')} alt="" />;
  return (
    <span className="badge" aria-hidden="true">
      <Icon name="image" size={20} />
    </span>
  );
}
