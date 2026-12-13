import { useNavigate } from 'react-router-dom';
import { coupleApi } from '../../api/couple.api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';

const DISCONNECT = {
  title: 'לנתק את היומן הזוגי?',
  body: 'היומן המשותף יוסתר משניכם אבל יישמר. אם תתחברו שוב, הכול יחזור.',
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
        היומן הזוגי מחובר עם {partner?.name || 'בן/בת הזוג'}. אחרי ניתוק הוא יוסתר משניכם אבל יישמר, ואם תתחברו שוב הכול
        יחזור.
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
