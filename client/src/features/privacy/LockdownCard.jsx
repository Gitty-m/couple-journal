import { privacyApi } from '../../api/privacy.api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useSocial } from '../../context/SocialContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';

/** Makes everything private at once. `onDone` gets the new summary. */
export default function LockdownCard({ isCouple, onDone }) {
  const { spaceId, reloadProfile } = useSocial();
  const { features } = useAuth();
  const { coupleSpace } = useSpace();
  const showToast = useToast();
  const confirm = useConfirm();
  const everything = features.stories ? 'הפרופיל, כל החוויות והסטוריז הפעילים' : 'הפרופיל וכל החוויות';
  const where = coupleSpace ? 'בשני היומנים, המשותף והאישי,' : 'ביומן';
  const lockdownQuestion = {
    title: 'להפוך הכול לפרטי?',
    body: `${everything} ${where} יהיו גלויים רק ${isCouple ? 'לכם' : 'לך'}. אפשר לשתף שוב בכל רגע.`,
    confirmLabel: 'להפוך לפרטי',
  };

  const lockdown = useSubmit(async () => {
    onDone(await privacyApi.lockdown(spaceId));
    await reloadProfile();
    showToast('הכול פרטי עכשיו');
  });

  return (
    <section className="card danger-zone">
      <h2>להפוך הכול לפרטי</h2>
      <p className="muted">
        בלחיצה אחת: {everything} {where} {isCouple ? 'יהיו גלויים רק לכם' : 'יהיו גלויים רק לך'}. העוקבים והתגובות
        נשמרים, ואפשר לשתף שוב מתי ש{isCouple ? 'תרצו' : 'תרצה/י'}.
      </p>
      <ErrorMessage error={lockdown.error} />
      <button
        type="button"
        className="btn danger block"
        disabled={lockdown.pending}
        onClick={async () => (await confirm(lockdownQuestion)) && lockdown.run()}
      >
        {lockdown.pending ? 'רגע...' : 'להפוך הכול לפרטי'}
      </button>
    </section>
  );
}
