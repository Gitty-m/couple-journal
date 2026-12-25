import { useState } from 'react';
import { usersApi } from '../../api/users.api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import { formatDate } from '../../utils/dates.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import FormField from '../../components/common/FormField.jsx';
import Icon from '../../components/common/Icon.jsx';

/**
 * A recovery code for a forgotten password: no email is sent, so this code, saved somewhere safe, is the way back in.
 * It is shown once, right after it's made. Making a new one replaces it. Accounts without a password have nothing here.
 */
export default function RecoveryCodeCard() {
  const { user, refreshUser } = useAuth();
  const confirm = useConfirm();
  const [asking, setAsking] = useState(false);
  const [currentPassword, setCurrent] = useState('');
  const [code, setCode] = useState(null);
  const [copied, setCopied] = useState(false);
  const make = useSubmit(async () => {
    const made = await usersApi.makeRecoveryCode({ currentPassword });
    setCode(made.code);
    setAsking(false);
    setCurrent('');
    await refreshUser();
  });
  const remove = useSubmit(async () => {
    const yes = await confirm({
      title: 'למחוק את קוד השחזור?',
      body: 'אחרי זה אי אפשר יהיה לבחור סיסמה חדשה בעצמכם אם תשכחו אותה.',
      confirmLabel: 'מחיקת הקוד',
      tone: 'danger',
    });
    if (!yes) return;
    await usersApi.removeRecoveryCode();
    setCode(null);
    await refreshUser();
  });
  if (!user.hasPassword) return null;

  return (
    <div className="recovery" id="recovery">
      <h3 className="devices-title">קוד שחזור לסיסמה</h3>
      <p className="muted">
        {user.recoveryCodeAt
          ? `יש קוד שחזור מ־${formatDate(user.recoveryCodeAt)}. אם שכחתם את הסיסמה, נכנסים איתו דרך "שכחתי סיסמה".`
          : 'אם תשכחו את הסיסמה, קוד שחזור ששמרתם מראש מאפשר לבחור סיסמה חדשה בעצמכם.'}
      </p>
      {code && (
        <div className="recovery-code" role="status">
          <p>זה הקוד, והוא מוצג רק עכשיו. כדאי לשמור אותו במקום בטוח, למשל במנהל הסיסמאות:</p>
          <code dir="ltr">{code}</code>
          <button
            type="button"
            className="btn small ghost"
            onClick={() =>
              navigator.clipboard?.writeText(code).then(
                () => setCopied(true),
                () => {},
              )
            }
          >
            <Icon name="copy" size={15} />
            {copied ? 'הועתק' : 'העתקה'}
          </button>
        </div>
      )}
      {asking ? (
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            make.run();
          }}
        >
          <FormField
            label="הסיסמה הנוכחית"
            type="password"
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrent(e.target.value)}
          />
          <ErrorMessage error={make.error} />
          <div className="confirm-actions">
            <button className="btn" disabled={make.pending}>
              {make.pending ? 'רגע...' : 'יצירת הקוד'}
            </button>
            <button type="button" className="btn ghost" onClick={() => setAsking(false)}>
              ביטול
            </button>
          </div>
        </form>
      ) : (
        <div className="confirm-actions">
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              setCopied(false);
              setAsking(true);
            }}
          >
            {user.recoveryCodeAt ? 'קוד חדש במקום הישן' : 'יצירת קוד שחזור'}
          </button>
          {user.recoveryCodeAt && (
            <button type="button" className="btn ghost" disabled={remove.pending} onClick={() => remove.run()}>
              מחיקת הקוד
            </button>
          )}
        </div>
      )}
      <ErrorMessage error={remove.error} />
    </div>
  );
}
