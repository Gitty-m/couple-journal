import { useEffect, useState } from 'react';
import { pushApi } from '../../api/push.api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import { isInstalled, isIphone, isOn, isSupported, permission, turnOff, turnOn } from './pushReminders.js';

/** Which of the explanations below applies on this device. */
function situation() {
  if (isIphone() && !isInstalled()) return 'iphone';
  if (!window.isSecureContext) return 'insecure';
  if (!isSupported()) return 'unsupported';
  if (permission() === 'denied') return 'blocked';
  return 'ready';
}

/** Settings: reminders before events, turned on separately on each phone or computer. */
export default function RemindersCard() {
  const { user } = useAuth();
  const showToast = useToast();
  const [on, setOn] = useState(null);
  const where = situation();

  useEffect(() => {
    let current = true;
    if (where === 'ready')
      isOn(user.id).then(
        (value) => current && setOn(value),
        () => current && setOn(false),
      );
    return () => {
      current = false;
    };
  }, [user.id, where]);

  const start = useSubmit(async () => {
    await turnOn(user.id);
    setOn(true);
    showToast('התזכורות פועלות במכשיר הזה');
  });
  const stop = useSubmit(async () => {
    await turnOff(user.id);
    setOn(false);
    showToast('התזכורות כבויות במכשיר הזה');
  });
  const test = useSubmit(async () => {
    const { delivered } = await pushApi.test();
    showToast(delivered ? 'נשלחה הודעת ניסיון' : 'הודעת הניסיון לא הגיעה לאף מכשיר. אפשר לכבות ולהפעיל שוב');
  });

  return (
    <section id="reminders">
      <h2 className="section-title">תזכורות לטלפון</h2>
      <div className="card stack">
        <p className="muted">
          הודעה שבוע לפני אירוע, יום לפני וביום עצמו, בין 9 בבוקר ל־9 בערב. ההודעה מראה רק את שם האירוע ומתי הוא, וכל
          מכשיר מופעל בנפרד.
        </p>
        {where === 'iphone' && (
          <p>
            באייפון, תזכורות מגיעות רק כשהיומן פתוח ממסך הבית: בספארי לוחצים על כפתור השיתוף, בוחרים ״הוספה למסך הבית״,
            ופותחים את היומן מהסמל החדש. שם נכנסים שוב לחשבון ומפעילים את התזכורות.
          </p>
        )}
        {where === 'insecure' && (
          <p>תזכורות עובדות רק בכתובת המאובטחת של היומן, זו שמתחילה ב־https. כדאי לפתוח את היומן בה ולהפעיל שם.</p>
        )}
        {where === 'unsupported' && (
          <p>בדפדפן הזה אי אפשר לקבל תזכורות. באנדרואיד הן עובדות בכרום, ובאייפון צריך iOS 16.4 ומעלה.</p>
        )}
        {where === 'blocked' && (
          <p>ההתראות חסומות ליומן בהגדרות של הדפדפן או של הטלפון. אחרי שמתירים אותן שם, אפשר להפעיל את התזכורות כאן.</p>
        )}
        {where === 'ready' && on === false && (
          <button type="button" className="btn" disabled={start.pending} onClick={() => start.run()}>
            {start.pending ? 'מפעיל…' : 'הפעלת תזכורות במכשיר הזה'}
          </button>
        )}
        {where === 'ready' && on && (
          <>
            <div>התזכורות פועלות במכשיר הזה.</div>
            <button type="button" className="btn ghost" disabled={test.pending} onClick={() => test.run()}>
              שליחת הודעת ניסיון
            </button>
            <button type="button" className="btn ghost" disabled={stop.pending} onClick={() => stop.run()}>
              כיבוי במכשיר הזה
            </button>
          </>
        )}
        <ErrorMessage error={start.error || stop.error || test.error} />
      </div>
    </section>
  );
}
