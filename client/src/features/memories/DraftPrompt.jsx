import { Link } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useAppLayout } from '../../hooks/useAppLayout.js';
import { timeAgo } from '../../utils/dates.js';
import { memoryDrafts } from './memoryDrafts.js';

/** A memory that was left in the middle (a reload, another app): the way back to it. Nothing when there is none. */
export default function DraftPrompt() {
  const { user } = useAuth();
  const { currentSpace, isGone } = useSpace();
  const { openDialog } = useAppLayout(); // Closing a dialog refreshes the page, and this with it
  const [draft] = memoryDrafts.list(user.id, currentSpace.id, isGone);
  if (!draft) return null;

  const body = (
    <>
      <span className="badge">
        <Icon name="pencil" size={20} />
      </span>
      <span className="body">
        <span className="title">{draft.base?.id ? 'שינוי שעוד לא נשמר' : 'חוויה שעוד לא נשמרה'}</span>
        <span className="sub">
          {draft.form.title && `${draft.form.title} · `}
          {timeAgo(draft.savedAt)}, רק במכשיר הזה
        </span>
      </span>
      <Icon name="chevron-left" size={18} className="chevron" />
    </>
  );
  if (draft.base?.id)
    return (
      <Link to={`/memories/${draft.base.id}`} className="row prompt-row">
        {body}
      </Link>
    );
  return (
    <button type="button" className="row prompt-row" onClick={() => openDialog('memory', { draft })}>
      {body}
    </button>
  );
}
