import { useState } from 'react';
import { usersApi } from '../../api/users.api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import FormField from '../../components/common/FormField.jsx';
import { keepOn } from '../reminders/pushReminders.js';

/** For new passwords. Matches the server's MIN_PASSWORD_LENGTH. */
const MIN_PASSWORD_LENGTH = 8;

/**
 * A new password from inside the app, with the current one. An account that signs in only with Google sets its first
 * one here. The server ends the other devices' sessions, and this one stays signed in.
 */
export default function PasswordCard() {
  const { user, refreshUser } = useAuth();
  const showToast = useToast();
  const [open, setOpen] = useState(false);
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const save = useSubmit(async () => {
    await usersApi.changePassword({ currentPassword: user.hasPassword ? currentPassword : undefined, newPassword });
    // The password signed every other session out, and this one in anew: its reminders go with the new one.
    keepOn(user.id).catch(() => {});
    await refreshUser();
    setOpen(false);
    setCurrent('');
    setNew('');
    showToast('הסיסמה הוחלפה. במכשירים האחרים צריך להתחבר מחדש');
  });

  if (!open) {
    return (
      <button type="button" className="btn ghost" onClick={() => setOpen(true)}>
        {user.hasPassword ? 'שינוי סיסמה' : 'הוספת סיסמה לכניסה עם אימייל'}
      </button>
    );
  }
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        save.run();
      }}
    >
      {user.hasPassword && (
        <FormField
          label="הסיסמה הנוכחית"
          type="password"
          required
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrent(e.target.value)}
        />
      )}
      <FormField
        label="הסיסמה החדשה"
        type="password"
        required
        minLength={MIN_PASSWORD_LENGTH}
        autoComplete="new-password"
        placeholder={`לפחות ${MIN_PASSWORD_LENGTH} תווים`}
        value={newPassword}
        onChange={(e) => setNew(e.target.value)}
      />
      <ErrorMessage error={save.error} />
      <div className="confirm-actions">
        <button className="btn" disabled={save.pending}>
          {save.pending ? 'רגע...' : 'שמירת הסיסמה'}
        </button>
        <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
          ביטול
        </button>
      </div>
    </form>
  );
}
