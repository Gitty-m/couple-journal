import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import FormField from '../../components/common/FormField.jsx';
import {
  LOCK_AFTER,
  MAX_FAILURES,
  PIN_LENGTH,
  appLock,
  canUseBiometrics,
  hashPin,
  isValidPin,
  pinMatches,
  registerBiometrics,
} from './appLock.js';
import { useAppLock } from './LockGate.jsx';

const codeError = (message) => new Error(message);

/** Settings: a code for this device (and its fingerprint or face), when it locks, and turning it off. */
export default function LockCard() {
  const { user } = useAuth();
  const { settings, changed, keepOpen } = useAppLock();
  const showToast = useToast();
  const [biometrics, setBiometrics] = useState(false);
  useEffect(() => {
    canUseBiometrics().then(setBiometrics);
  }, []);

  const save = (next) => {
    if (!appLock.save(user.id, next)) throw codeError('הדפדפן לא הרשה לשמור כאן את הנעילה');
    keepOpen();
    changed();
  };

  return (
    <section id="lock">
      <h2 className="section-title">נעילה במכשיר הזה</h2>
      <div className="card stack">
        <p className="muted">
          קוד לפני שהיומן נפתח בטלפון או במחשב הזה, למקרה שמישהו אחר מרים אותו. הקוד נשמר רק כאן, וכל מכשיר נעול בנפרד.
          הנעילה לא מחליפה את נעילת הטלפון עצמו, ששומרת על כל מה שבו.
        </p>
        {settings ? (
          <LockOn {...{ settings, save, biometrics, user, showToast }} onWrong={changed} />
        ) : (
          <LockSetup save={save} showToast={showToast} />
        )}
      </div>
    </section>
  );
}

function LockSetup({ save, showToast }) {
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState('');
  const [again, setAgain] = useState('');
  const submit = useSubmit(async () => {
    if (!isValidPin(pin)) throw codeError(`הקוד צריך להיות ${PIN_LENGTH.min} עד ${PIN_LENGTH.max} ספרות`);
    if (pin !== again) throw codeError('הקודים לא זהים');
    save({ ...(await hashPin(pin)), afterMinutes: 1, credentialId: null, failures: 0, waitUntil: null });
    showToast('הנעילה פועלת');
  });
  if (!open)
    return (
      <button type="button" className="btn ghost" onClick={() => setOpen(true)}>
        הפעלת נעילה בקוד
      </button>
    );
  const digits = (setter) => (e) => setter(e.target.value.replace(/\D/g, ''));
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        submit.run();
      }}
    >
      <FormField
        label={`קוד של ${PIN_LENGTH.min} עד ${PIN_LENGTH.max} ספרות`}
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={PIN_LENGTH.max}
        required
        value={pin}
        onChange={digits(setPin)}
      />
      <FormField
        label="שוב את אותו הקוד"
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={PIN_LENGTH.max}
        required
        value={again}
        onChange={digits(setAgain)}
      />
      <ErrorMessage error={submit.error} />
      <div className="confirm-actions">
        <button className="btn" disabled={submit.pending}>
          הפעלת הנעילה
        </button>
        <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
          ביטול
        </button>
      </div>
    </form>
  );
}

function LockOn({ settings, save, biometrics, user, showToast, onWrong }) {
  const { logout } = useAuth();
  const [offCode, setOffCode] = useState('');
  const addFingerprint = useSubmit(async () => {
    let credentialId;
    try {
      credentialId = await registerBiometrics(user);
    } catch {
      throw codeError('הטלפון לא אישר את טביעת האצבע או הפנים. אפשר לנסות שוב');
    }
    save({ ...settings, credentialId });
    showToast('אפשר לפתוח גם בטביעת אצבע או בפנים');
  });
  const turnOff = useSubmit(async () => {
    // As on the lock's own screen, and in the same count: whoever holds an open phone can't try codes here until one fits
    const latest = appLock.read(user.id) ?? settings;
    const wait = Math.ceil(((latest.waitUntil ?? 0) - Date.now()) / 1000);
    if (wait > 0) throw codeError(`אפשר לנסות שוב בעוד ${wait} שניות`);
    if (!(await pinMatches(offCode, latest))) {
      const { failures } = appLock.recordFailure(user.id) ?? { failures: MAX_FAILURES };
      onWrong();
      setOffCode('');
      if (failures >= MAX_FAILURES) return logout();
      throw codeError(`הקוד לא נכון. נשארו ${MAX_FAILURES - failures} ניסיונות לפני שתצטרכו להתחבר מחדש עם הסיסמה`);
    }
    save(null);
    showToast('הנעילה כבויה במכשיר הזה');
  });

  return (
    <>
      <FormField
        as="select"
        label="מתי ננעל כשחוזרים ליומן"
        value={settings.afterMinutes}
        onChange={(e) => save({ ...settings, afterMinutes: Number(e.target.value) })}
      >
        {LOCK_AFTER.map((option) => (
          <option key={option.minutes} value={option.minutes}>
            {option.label}
          </option>
        ))}
      </FormField>
      {biometrics &&
        (settings.credentialId ? (
          <button type="button" className="btn ghost" onClick={() => save({ ...settings, credentialId: null })}>
            הפסקת הפתיחה בטביעת אצבע או בפנים
          </button>
        ) : (
          <button type="button" className="btn ghost" disabled={addFingerprint.pending} onClick={addFingerprint.run}>
            פתיחה גם בטביעת אצבע או בפנים
          </button>
        ))}
      <ErrorMessage error={addFingerprint.error} />
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          turnOff.run();
        }}
      >
        <FormField
          label="כדי לכבות את הנעילה: הקוד"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          maxLength={PIN_LENGTH.max}
          value={offCode}
          onChange={(e) => setOffCode(e.target.value.replace(/\D/g, ''))}
        />
        <ErrorMessage error={turnOff.error} />
        <button className="btn ghost" disabled={turnOff.pending || offCode.length < PIN_LENGTH.min}>
          כיבוי הנעילה
        </button>
      </form>
    </>
  );
}
