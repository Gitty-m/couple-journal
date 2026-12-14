import { useNavigate } from 'react-router-dom';
import { coupleApi } from '../../api/couple.api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';

/** What disconnecting does (couple.service.js, audience.service.js). It happens at once, to both. */
const DISCONNECT = {
  title: 'לנתק את היומן הזוגי?',
  body: (
    <ul className="confirm-list">
      <li>
        <b>נשאר לכל אחד מכם:</b> היומן האישי, עם כל מה שנכתב בו.
      </li>
      <li>
        <b>לא ייפתח יותר לאף אחד:</b> היומן הזוגי, עם כל החוויות, התמונות, האירועים והרעיונות שבו. גם חוויות ששיתפתם
        ממנו בקישור או בקהילה ייעלמו.
      </li>
      <li>
        <b>לא נמחק כלום:</b> אם תתחברו שוב, רק שניכם, הכול יחזור.
      </li>
      <li>
        <b>אחרי הניתוק אי אפשר להוריד עותק</b> של היומן הזוגי. אם רוצים אחד, זה הזמן.
      </li>
    </ul>
  ),
  confirmLabel: 'ניתוק',
  tone: 'danger',
};

/** Ends the shared journal (it's kept, see couple.service.js), and leads to what is left: the personal one. */
export default function DisconnectCard() {
  const { partner, reloadSpaces } = useSpace();
  const showToast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();

  const disconnect = useSubmit(async () => {
    await coupleApi.disconnect();
    await reloadSpaces();
    navigate('/');
    showToast('היומן הזוגי נותק');
  });

  return (
    <section className="card danger-zone">
      <h2>אזור רגיש</h2>
      <p className="muted">
        היומן הזוגי מחובר עם {partner?.name || 'בן/בת הזוג'}. ניתוק סוגר אותו לשניכם מיד, בלי למחוק אותו. לפני זה כדאי{' '}
        <a href="#export">להוריד עותק</a>.
      </p>
      <ErrorMessage error={disconnect.error} />
      <button
        type="button"
        className="btn danger block"
        disabled={disconnect.pending}
        onClick={async () => (await confirm(DISCONNECT)) && disconnect.run()}
      >
        ניתוק היומן הזוגי
      </button>
    </section>
  );
}
