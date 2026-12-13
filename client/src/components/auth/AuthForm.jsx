import { useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import FormField from '../common/FormField.jsx';
import ErrorMessage from '../common/ErrorMessage.jsx';
import GoogleSignInButton from './GoogleSignInButton.jsx';

/** For new passwords. Matches the server's MIN_PASSWORD_LENGTH. */
const MIN_PASSWORD_LENGTH = 8;

/**
 * Email + password form plus "continue with Google".
 * After a successful sign-in the <GuestOnly> route guard handles the redirect.
 */
export default function AuthForm({ mode }) {
  const isRegister = mode === 'register';
  const { register, login, loginWithGoogle, googleClientId } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const submit = useSubmit(() => (isRegister ? register : login)({ email, password }));
  const google = useSubmit(loginWithGoogle);

  const action = isRegister ? 'הרשמה' : 'כניסה';

  return (
    <>
      <GoogleSignInButton clientId={googleClientId} onCredential={google.run} />
      {googleClientId && <div className="divider">או עם אימייל</div>}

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
          label="סיסמה"
          type="password"
          required
          minLength={isRegister ? MIN_PASSWORD_LENGTH : undefined}
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          placeholder={isRegister ? `לפחות ${MIN_PASSWORD_LENGTH} תווים` : undefined}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <ErrorMessage error={submit.error || google.error} />
        <button className="btn block" disabled={submit.pending}>
          {submit.pending ? 'רגע...' : action}
        </button>
      </form>
    </>
  );
}
