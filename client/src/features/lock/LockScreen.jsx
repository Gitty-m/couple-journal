import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDialog } from '../../hooks/useDialog.js';
import { UNSAVED_HERE, hasUnsavedHere } from '../../utils/unsavedHere.js';
import Logo from '../../components/common/Logo.jsx';
import Icon from '../../components/common/Icon.jsx';
import { MAX_FAILURES, PIN_LENGTH, appLock, checkBiometrics, pinMatches } from './appLock.js';

const TITLE = 'היומן נעול · יומן זוגי';
const NO_WAY_OUT = () => {}; // Escape, or the phone's back gesture, doesn't open it

/** The tab says it's locked, and then again what it said before. */
function useLockedTitle() {
  useEffect(() => {
    const before = document.title;
    document.title = TITLE;
    return () => {
      if (document.title === TITLE) document.title = before;
    };
  }, []);
}

/** The code, or the phone's fingerprint or face, before the journal shows. Covers the page, and any dialog open in it. */
export default function LockScreen({ user, settings, onUnlock, onChange }) {
  const { logout } = useAuth();
  useLockedTitle();
  const ref = useDialog(NO_WAY_OUT);
  const [warned, setWarned] = useState(false);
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

  const succeeded = () => {
    appLock.recordSuccess(user.id);
    onChange();
    onUnlock();
  };

  const tryPin = async (e) => {
    e.preventDefault();
    if (waitSeconds > 0 || checking || pin.length < PIN_LENGTH.min) return;
    // Another tab may have counted wrong codes since this one read the lock: its wait holds here too.
    const latest = appLock.read(user.id) ?? settings;
    if ((latest.waitUntil ?? 0) > Date.now()) {
      onChange();
      setNow(Date.now());
      return;
    }
    setChecking(true);
    const right = await pinMatches(pin, latest);
    setChecking(false);
    setPin('');
    if (right) return succeeded();
    const { failures } = appLock.recordFailure(user.id) ?? { failures: MAX_FAILURES };
    onChange();
    setNow(Date.now());
    // The lock goes with everything else kept here for this person, once the server ended the session.
    if (failures >= MAX_FAILURES) return signOut();
    setMessage(`הקוד לא נכון. נשארו ${MAX_FAILURES - failures} ניסיונות לפני שתצטרכו להתחבר מחדש עם הסיסמה`);
  };

  /** True once signed out. Without a connection the session can't end, so the journal stays locked. */
  const signOut = async () => {
    try {
      await logout();
      return true;
    } catch {
      setMessage('אין חיבור לשרת, אז אי אפשר להתנתק עכשיו. היומן נשאר נעול');
      return false;
    }
  };

  /** Signing out erases what wasn't saved, so with something unsaved the first press only says so. */
  const forgot = () => {
    if (warned || !hasUnsavedHere(user.id)) return signOut();
    setWarned(true);
    setMessage(`${UNSAVED_HERE} לחיצה נוספת תנתק בכל זאת.`);
  };

  const tryBiometrics = async () => {
    if (await checkBiometrics(settings.credentialId)) succeeded();
    else setMessage('הזיהוי לא הצליח. אפשר לנסות שוב, או להקליד את הקוד');
  };

  return createPortal(
    <dialog ref={ref} className="lock-layer" data-cover="" aria-labelledby="lock-title">
      <main className="auth fade-in">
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
              data-autofocus=""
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
          <button type="button" className="lock-forgot" onClick={forgot}>
            שכחתי את הקוד: התנתקות, וכניסה מחדש עם הסיסמה
          </button>
        </div>
      </main>
    </dialog>,
    document.body,
  );
}
