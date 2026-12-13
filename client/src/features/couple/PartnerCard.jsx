import { coupleApi } from '../../api/couple.api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import Icon from '../../components/common/Icon.jsx';

const DISCONNECT = {
  title: 'לנתק את היומן הזוגי?',
  body: 'היומן המשותף יוסתר משניכם אבל יישמר. אם תתחברו שוב, הכול יחזור.',
  confirmLabel: 'ניתוק',
  tone: 'danger',
};

export default function PartnerCard() {
  const { partner, reloadSpaces } = useSpace();
  const showToast = useToast();
  const confirm = useConfirm();

  const disconnect = useSubmit(async () => {
    await coupleApi.disconnect();
    await reloadSpaces();
    showToast('היומן הזוגי נותק');
  });

  return (
    <div className="card stack">
      <div className="row plain">
        <span className="badge partner-badge">
          <Icon name="heart" size={20} />
        </span>
        <span className="body">
          <span className="title">מחוברים עם {partner?.name || 'בן/בת הזוג'}</span>
          <span className="sub">שניכם רואים ומעדכנים את אותו יומן. מה שב"שלי" נשאר רק אצלך.</span>
        </span>
      </div>
      <ErrorMessage error={disconnect.error} />
      <button
        type="button"
        className="btn danger block"
        disabled={disconnect.pending}
        onClick={async () => (await confirm(DISCONNECT)) && disconnect.run()}
      >
        ניתוק היומן הזוגי
      </button>
    </div>
  );
}
