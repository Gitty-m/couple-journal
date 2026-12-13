import { coupleApi } from '../../api/couple.api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import Icon from '../../components/common/Icon.jsx';
import Modal from '../../components/common/Modal.jsx';

/**
 * Shown once, right after Google was linked to an account that had a password. Someone else may have opened that
 * account with this email, so when it is already paired the notice says with whom, and can end it on the spot.
 */
export default function LinkedAccountNotice() {
  const { accountLinked, dismissAccountLinked } = useAuth();
  const { coupleSpace, partner, reloadSpaces } = useSpace();
  const showToast = useToast();

  const disconnect = useSubmit(async () => {
    await coupleApi.disconnect();
    dismissAccountLinked();
    await reloadSpaces();
    showToast('היומן הזוגי נותק');
  });

  if (!accountLinked) return null;

  return (
    <Modal title="החשבון חובר ל־Google" onClose={dismissAccountLinked}>
      <div className="stack">
        <p className="muted">לאימייל הזה כבר היה חשבון עם סיסמה. הסיסמה הישנה בוטלה, ומעכשיו נכנסים עם Google.</p>
        {coupleSpace ? (
          <>
            <div className="banner">
              <Icon name="heart" size={20} />
              <span>
                החשבון מחובר ליומן זוגי עם <b>{partner?.name || 'מישהו שלא מילא שם'}</b>. אם זה לא בן/בת הזוג שלך, נתקו
                עכשיו.
              </span>
            </div>
            <ErrorMessage error={disconnect.error} />
            <button type="button" className="btn ghost block" onClick={dismissAccountLinked}>
              הכול מוכר לי
            </button>
            <button
              type="button"
              className="btn danger block"
              disabled={disconnect.pending}
              onClick={() => disconnect.run()}
            >
              ניתוק היומן הזוגי
            </button>
          </>
        ) : (
          <button type="button" className="btn block" onClick={dismissAccountLinked}>
            הבנתי
          </button>
        )}
      </div>
    </Modal>
  );
}
