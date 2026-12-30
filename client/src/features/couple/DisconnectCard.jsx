import { Link, useNavigate } from 'react-router-dom';
import { coupleApi } from '../../api/couple.api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import { partPath } from '../settings/settingsSections.js';

/** What disconnecting does (couple.service.js, audience.service.js). It happens at once, to both. */
const disconnectQuestion = (partnerName) => ({
  title: 'לנתק את היומן הזוגי?',
  body: (
    <ul className="confirm-list">
      <li>
        <b>נשאר לכל אחד מכם:</b> היומן האישי, עם כל מה שנכתב בו.
      </li>
      <li>
        <b>לא ייפתח יותר באפליקציה:</b> היומן הזוגי, עם כל החוויות, התמונות, האירועים והרעיונות שבו. גם חוויות ששיתפתם
        ממנו בקישור או בקהילה ייעלמו.
      </li>
      <li>
        <b>במשך 30 יום</b> שניכם יכולים להוריד עותק שלו בהגדרות. ביומן של {partnerName} תופיע הודעה שניתקת.
      </li>
      <li>
        <b>לא נמחק כלום:</b> אם תתחברו שוב, רק שניכם, הכול יחזור.
      </li>
    </ul>
  ),
  confirmLabel: 'ניתוק',
  tone: 'danger',
});

/** When the partner deleted their account: closing the shared journal that stayed here, to pair anew. */
const CLOSE_ALONE = {
  title: 'לסגור את היומן המשותף?',
  body: (
    <ul className="confirm-list">
      <li>
        <b>לא ייפתח יותר באפליקציה:</b> היומן המשותף, עם כל מה שבו. גם חוויות ששיתפתם ממנו בקישור או בקהילה ייעלמו.
      </li>
      <li>
        <b>במשך 30 יום</b> אפשר להוריד עותק שלו בהגדרות. אחרי זה הוא לא יחזור, כי החשבון של בן/בת הזוג נמחק.
      </li>
      <li>
        <b>נשאר:</b> היומן האישי, ואפשר לחבר בן או בת זוג מחדש.
      </li>
    </ul>
  ),
  confirmLabel: 'סגירה',
  tone: 'danger',
};

/** Ends the shared journal (it's kept, see couple.service.js), and leads to what is left: the personal one. */
export default function DisconnectCard() {
  const { coupleSpace, partner, reloadSpaces } = useSpace();
  const alone = coupleSpace.members.length < 2;
  const showToast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();

  const disconnect = useSubmit(async () => {
    await coupleApi.disconnect();
    await reloadSpaces();
    navigate('/');
    showToast(alone ? 'היומן המשותף נסגר' : 'היומן הזוגי נותק');
  });

  return (
    <section className="card danger-zone">
      <h2>אזור רגיש</h2>
      <p className="muted">
        {alone
          ? 'החשבון של בן/בת הזוג נמחק, והיומן המשותף נשאר פתוח אצלך. כדי לחבר בן או בת זוג מחדש, סוגרים אותו כאן. לפני זה כדאי '
          : `היומן הזוגי מחובר עם ${partner?.name || 'בן/בת הזוג'}. ניתוק סוגר אותו לשניכם מיד, בלי למחוק אותו. לפני זה כדאי `}
        <Link to={partPath('export')}>להוריד עותק</Link>.
      </p>
      <ErrorMessage error={disconnect.error} />
      <button
        type="button"
        className="btn danger block"
        disabled={disconnect.pending}
        onClick={async () =>
          (await confirm(alone ? CLOSE_ALONE : disconnectQuestion(partner?.name || 'בן/בת הזוג'))) && disconnect.run()
        }
      >
        {alone ? 'סגירת היומן המשותף' : 'ניתוק היומן הזוגי'}
      </button>
    </section>
  );
}
