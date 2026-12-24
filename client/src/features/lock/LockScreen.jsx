import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import Logo from '../../components/common/Logo.jsx';
import Icon from '../../components/common/Icon.jsx';
import { MAX_FAILURES, PIN_LENGTH, appLock, checkBiometrics, pinMatches, waitAfter } from './appLock.js';

/** The code, or the phone's fingerprint or face, before the journal shows. */
export default function LockScreen({ user, settings, onUnlock, onChange }) {
  const { logout } = useAuth();
  const [pin, setPin] = useState('');
  const [message, setMessage] = useState('');
  const [checking, setChecking] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const waitSeconds = Math.max(0, Math.ceil(((settings.waitUntil ?? 0) - now) / 1000));

  useEffect(() => {
    if (waitSeconds === 0) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [waitSeconds]);

  const record = (changes) => {
    appLock.save(user.id, { ...settings, ...changes });
    onChange();
  };

  const tryPin = async (e) => {
    e.preventDefault();
    if (waitSeconds > 0 || checking || pin.length < PIN_LENGTH.min) return;
    setChecking(true);
    const right = await pinMatches(pin, settings);
    setChecking(false);
    setPin('');
    if (right) {
      record({ failures: 0, waitUntil: null });
      onUnlock();
      return;
    }
    const failures = (settings.failures ?? 0) + 1;
    if (failures >= MAX_FAILURES) {
      await logout(); // the lock goes with everything else kept here for this person
      return;
    }
    const wait = waitAfter(failures);
    record({ failures, waitUntil: wait ? Date.now() + wait * 1000 : null });
    setNow(Date.now());
    setMessage(`הקוד לא נכון. נשארו ${MAX_FAILURES - failures} ניסיונות לפני שתצטרכו להתחבר מחדש עם הסיסמה`);
  };

  const tryBiometrics = async () => {
    if (await checkBiometrics(settings.credentialId)) {
      record({ failures: 0, waitUntil: null });
      onUnlock();
    } else setMessage('הזיהוי לא הצליח. אפשר לנסות שוב, או להקליד את הקוד');
  };

  return (
    <main className="auth fade-in" aria-labelledby="lock-title">
      <div className="card lock-card">
        <div className="head">
          <Logo size={56} />
          <h1 id="lock-title">היומן נעול</h1>
          <p>מקלידים את הקוד של המכשיר הזה</p>
        </div>
        <form className="form" onSubmit={tryPin}>
          <label htmlFor="lock-pin" className="sr-only">
            קוד הנעילה
          </label>
          <input
            id="lock-pin"
            className="search-input lock-pin"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            pattern="\d*"
            maxLength={PIN_LENGTH.max}
            placeholder="הקוד"
            value={pin}
            disabled={waitSeconds > 0}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            autoFocus
          />
          <p className="lock-message" role="status">
            {waitSeconds > 0 ? `אפשר לנסות שוב בעוד ${waitSeconds} שניות` : message}
          </p>
          <button className="btn block" disabled={waitSeconds > 0 || checking || pin.length < PIN_LENGTH.min}>
            פתיחה
          </button>
        </form>
        {settings.credentialId && (
          <button type="button" className="btn ghost block" onClick={tryBiometrics}>
            <Icon name="lock" size={18} />
            פתיחה בטביעת אצבע או בפנים
          </button>
        )}
        <button type="button" className="lock-forgot" onClick={() => logout()}>
          שכחתי את הקוד: התנתקות, וכניסה מחדש עם הסיסמה
        </button>
      </div>
    </main>
  );
}
