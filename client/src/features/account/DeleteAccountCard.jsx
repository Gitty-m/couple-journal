import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { connection } from '../../api/connection.js';
import { usersApi } from '../../api/users.api.js';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import FormField from '../../components/common/FormField.jsx';
import LoadStatus from '../../components/common/LoadStatus.jsx';
import { BACKUPS_TURN_OVER } from '../documents/backupsTurnOver.js';
import { partPath } from '../settings/settingsSections.js';

/** What deleting does (accountDeletion.service.js), as the server counted it just now. It can't be undone. */
const deleteQuestion = ({ withPartner, disconnected }) => ({
  title: 'למחוק את החשבון?',
  body: (
    <ul className="confirm-list">
      <li>
        <b>נמחק לתמיד:</b> החשבון, היומן האישי עם כל מה שבו, התשובות שלך לשאלת היום, והפרופיל בקהילה עם התגובות והלייקים
        שלו.
      </li>
      {withPartner > 0 && (
        <li>
          <b>נשאר אצל בן/בת הזוג:</b> היומן המשותף, עם כל מה שכתבת והעלית אליו, בלי השם שלך. תופיע שם הודעה שמחקת את
          החשבון.
        </li>
      )}
      {disconnected > 0 && (
        <li>
          <b>{disconnected > 1 ? 'יומנים משותפים שנותקו' : 'יומן משותף שנותק'}:</b> נשאר סגור בשרת, בלי השם שלך, עד שגם
          מי שהיה איתך בו מוחק את החשבון.
        </li>
      )}
      <li>
        <b>בגיבויים במחשב</b> שהיומן רץ עליו, החשבון נשאר עד שהם מתחלפים. {BACKUPS_TURN_OVER}
      </li>
    </ul>
  ),
  confirmLabel: 'מחיקה לתמיד',
  tone: 'danger',
});

/**
 * When the answer to the deletion was lost on the way, whether it happened: the session ends with the account, so a
 * session that is still there means it wasn't deleted. Asked once more, and a lost answer again stays unknown.
 */
async function wasDeleted() {
  try {
    await usersApi.getMe({ asking401: true });
    // An answer kept for offline use (public/sw.js) means the server wasn't reached, so it says nothing
    if (!connection.isOnline()) throw Object.assign(new Error('not reached'), { status: 0 });
    return false;
  } catch (err) {
    if (err.status === 401) return true;
    throw new Error(
      'התשובה לא הגיעה, ולכן לא ידוע אם החשבון נמחק. כשהחיבור יחזור, צריך לרענן את הדף: אם הוא נמחק, יופיע דף הכניסה.',
      { cause: err },
    );
  }
}

/** Deleting the account, after a copy and the password (the email, for an account that signs in only with Google). */
export default function DeleteAccountCard() {
  const { user, endedHere } = useAuth();
  const confirm = useConfirm();
  const showToast = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [secret, setSecret] = useState('');
  // What stays with someone else is counted by the server, by the rule deleting follows. Until it's known, nothing is
  // offered: a question that leaves out what stays would be the wrong question.
  const preview = useAsyncData(() => usersApi.deletionPreview(), []);
  const { withPartner = 0, disconnected = 0 } = preview.data ?? {};
  const close = () => {
    setOpen(false);
    setSecret('');
  };

  const remove = useSubmit(async () => {
    try {
      await usersApi.deleteMe(user.hasPassword ? { password: secret } : { email: secret });
    } catch (err) {
      if (err.status !== 0) throw err;
      if (!(await wasDeleted())) throw new Error('החשבון לא נמחק: התשובה לא הגיעה. אפשר לנסות שוב.', { cause: err });
    }
    endedHere({ deleted: true }); // The server already ended the session: this only clears this device, and the other tabs
    navigate('/login');
    showToast('החשבון נמחק');
  });

  return (
    <section className="card danger-zone">
      <h2>מחיקת החשבון</h2>
      <p className="muted">
        מוחק את החשבון ואת היומן האישי לתמיד.
        {withPartner > 0 && ' היומן המשותף נשאר אצל בן/בת הזוג.'} לפני זה כדאי{' '}
        <Link to={partPath('export')}>להוריד עותק</Link>.
      </p>
      <LoadStatus of={preview} title="לא הצלחנו לבדוק מה יישאר אחרי המחיקה" shape={null} compact />
      {preview.data && !open && (
        <button
          type="button"
          className="btn danger block"
          onClick={() => {
            preview.reload(); // as it is now, not as it was when the page opened
            setOpen(true);
          }}
        >
          מחיקת החשבון
        </button>
      )}
      {preview.data && open && (
        <form
          className="form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await confirm(deleteQuestion({ withPartner, disconnected }))) remove.run();
          }}
        >
          {user.hasPassword ? (
            <FormField
              label="הסיסמה, לאישור"
              type="password"
              required
              autoFocus
              autoComplete="current-password"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
            />
          ) : (
            <FormField
              label="האימייל של החשבון, לאישור"
              type="email"
              required
              autoFocus
              dir="ltr"
              autoComplete="off"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
            />
          )}
          <ErrorMessage error={remove.error} />
          <div className="confirm-actions">
            <button className="btn danger" disabled={remove.pending || preview.loading || preview.stale}>
              {remove.pending ? 'מוחק...' : 'מחיקת החשבון'}
            </button>
            <button type="button" className="btn ghost" onClick={close}>
              ביטול
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
