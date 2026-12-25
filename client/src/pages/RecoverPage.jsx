import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from '../components/auth/AuthLayout.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import FormField from '../components/common/FormField.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useSubmit } from '../hooks/useSubmit.js';

/** For new passwords. Matches the server's MIN_PASSWORD_LENGTH. */
const MIN_PASSWORD_LENGTH = 8;

/**
 * A forgotten password: a new one with the recovery code saved from the settings. No email is sent, so without a code
 * whoever runs the server sets one (scripts/set-password.js). After it, the <GuestOnly> guard leads into the app.
 */
export default function RecoverPage() {
  const { recover } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const submit = useSubmit(() => recover({ email, code, newPassword }));

  return (
    <AuthLayout
      title="שכחתי סיסמה"
      subtitle="עם קוד השחזור ששמרתם בהגדרות בוחרים סיסמה חדשה"
      footer={<Link to="/login">חזרה לכניסה</Link>}
    >
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          submit.run();
        }}
      >
        <FormField
          label="אימייל"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <FormField
          label="קוד השחזור"
          required
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          dir="ltr"
          placeholder="XXXX-XXXX-XXXX-XXXX-XXXX"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <FormField
          label="הסיסמה החדשה"
          type="password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          autoComplete="new-password"
          placeholder={`לפחות ${MIN_PASSWORD_LENGTH} תווים`}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
        <ErrorMessage error={submit.error} />
        <button className="btn block" disabled={submit.pending}>
          {submit.pending ? 'רגע...' : 'שמירת הסיסמה וכניסה'}
        </button>
      </form>
      <p className="muted hint">
        הקוד עובד פעם אחת. אחרי הכניסה כדאי ליצור קוד חדש בהגדרות. אין לכם קוד? מי שמפעיל את השרת יכול לקבוע סיסמה חדשה.
      </p>
    </AuthLayout>
  );
}
