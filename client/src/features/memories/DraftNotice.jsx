import { timeAgo } from '../../utils/dates.js';

/** At the top of the form: it goes on from a draft (`draft`), or there is one that could be gone on with (`offered`). */
export default function DraftNotice({ draft, offered, onStartOver, onContinue, onDrop }) {
  if (draft)
    return (
      <p className="draft-notice" role="status">
        ממשיכים מהטיוטה ששמורה במכשיר הזה ({timeAgo(draft.savedAt)}).{' '}
        <button type="button" className="link-btn" onClick={onStartOver}>
          להתחיל מחדש
        </button>
      </p>
    );
  if (!offered) return null;
  return (
    <p className="draft-notice" role="status">
      יש כאן טיוטה שעוד לא נכנסה ליומן{offered.form.title && `: "${offered.form.title}"`} ({timeAgo(offered.savedAt)}).{' '}
      <button type="button" className="link-btn" onClick={onContinue}>
        להמשיך אותה
      </button>{' '}
      <button type="button" className="link-btn" onClick={onDrop}>
        למחוק אותה
      </button>
    </p>
  );
}
