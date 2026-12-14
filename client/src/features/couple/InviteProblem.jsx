import { useShare } from '../../hooks/useShare.js';
import Icon from '../../components/common/Icon.jsx';

/** Why a code didn't open a journal, by the server's `details.code`. Nothing here says whose it was. */
const PROBLEMS = {
  invite_used: ['ההזמנה כבר נוצלה', 'כל הזמנה טובה לפעם אחת, ומישהו כבר הצטרף איתה.'],
  invite_cancelled: ['ההזמנה בוטלה', 'מי ששלח אותה ביטל אותה, או שלח חדשה במקומה.'],
  invite_expired: ['ההזמנה פגה', 'הזמנה טובה לשבוע, והשבוע הזה עבר.'],
  invite_unknown: ['אין הזמנה עם הקוד הזה', 'כדאי לבדוק שכל האותיות הועתקו. אם הן נכונות, צריך קוד חדש.'],
};

export const isInviteProblem = (error) => Boolean(PROBLEMS[error?.details?.code]);

/** An invitation that gives no access: what happened to it, and how to get one that does. */
export default function InviteProblem({ error }) {
  const share = useShare();
  const [title, text] = PROBLEMS[error.details.code];
  const ask = () =>
    share(
      { title: 'יומן זוגי', text: 'ניסיתי להצטרף ליומן הזוגי שלנו, אבל הקוד כבר לא עובד. אפשר לשלוח לי קוד חדש?' },
      'הבקשה הועתקה. נשאר לשלוח אותה',
    );
  return (
    <div className="invite-problem" role="alert">
      <b>{title}</b>
      <p>{text}</p>
      <button type="button" className="btn small ghost" onClick={ask}>
        <Icon name="send" size={16} />
        לבקש קוד חדש
      </button>
      <p className="muted">אפשר גם ליצור כאן בדף קוד משלך, ולשלוח אותו לבן או בת הזוג.</p>
    </div>
  );
}
