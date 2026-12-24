import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { coupleApi } from '../../api/couple.api.js';
import { usersApi } from '../../api/users.api.js';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import FormField from '../../components/common/FormField.jsx';

/** What deleting does (accountDeletion.service.js). It can't be undone. */
const deleteQuestion = (paired) => ({
  title: 'למחוק את החשבון?',
  body: (
    <ul className="confirm-list">
      <li>
        <b>נמחק לתמיד:</b> החשבון, היומן האישי עם כל מה שבו, והפרופיל בקהילה עם התגובות והלייקים שלו.
      </li>
      {paired && (
        <li>
          <b>נשאר אצל בן/בת הזוג:</b> היומן המשותף, עם כל מה שכתבת והעלית אליו, בלי השם שלך. תופיע שם הודעה שמחקת את
          החשבון.
        </li>
      )}
      <li>
        <b>בגיבויים במחשב</b> שהיומן רץ עליו, החשבון נשאר עד שהם מתחלפים, תוך שבוע.
      </li>
    </ul>
  ),
  confirmLabel: 'מחיקה לתמיד',
  tone: 'danger',
});

/** Deleting the account, after a copy and the password (the email, for an account that signs in only with Google). */
export default function DeleteAccountCard() {
  const { user, logout } = useAuth();
  const { coupleSpace } = useSpace();
  const confirm = useConfirm();
  const showToast = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [secret, setSecret] = useState('');
  // A shared journal disconnected lately stays with the other one too.
  const ended = useAsyncData(() => coupleApi.ended(), []).data?.spaces ?? [];
  // Only while someone else is still in it: a shared journal no one is left in goes too.
  const paired = [coupleSpace, ...ended].some((space) => space?.members.length > 1);
  const close = () => {
    setOpen(false);
    setSecret('');
  };

  const remove = useSubmit(async () => {
    await usersApi.deleteMe(user.hasPassword ? { password: secret } : { email: secret });
    await logout(); // The server already ended the session: this only clears what is kept on this device
    navigate('/login');
    showToast('החשבון נמחק');
  });

  return (
    <section className="card danger-zone">
      <h2>מחיקת החשבון</h2>
      <p className="muted">
        מוחק את החשבון ואת היומן האישי לתמיד.
        {paired && ' היומן המשותף נשאר אצל בן/בת הזוג.'} לפני זה כדאי <a href="#export">להוריד עותק</a>.
      </p>
      {!open ? (
        <button type="button" className="btn danger block" onClick={() => setOpen(true)}>
          מחיקת החשבון
        </button>
      ) : (
        <form
          className="form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await confirm(deleteQuestion(paired))) remove.run();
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
            <button className="btn danger" disabled={remove.pending}>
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
