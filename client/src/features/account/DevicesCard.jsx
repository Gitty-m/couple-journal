import { authApi } from '../../api/auth.api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import { timeAgo } from '../../utils/dates.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import Icon from '../../components/common/Icon.jsx';
import LoadStatus from '../../components/common/LoadStatus.jsx';

const isPhone = (device) => /אייפון|אייפד|אנדרואיד/.test(device);

/** The phones and computers signed in to the account, and a way to sign one out from here (a lost phone). */
export default function DevicesCard() {
  const sessions = useAsyncData(() => authApi.sessions(), []);
  const confirm = useConfirm();
  const showToast = useToast();
  const end = useSubmit(async (session) => {
    const yes = await confirm({
      title: `לנתק את ${session.device}?`,
      body: 'מי שמשתמש בו יצטרך להתחבר שוב עם הסיסמה.',
      confirmLabel: 'ניתוק',
    });
    if (!yes) return;
    await authApi.endSession(session.id);
    sessions.setData((list) => list.filter((s) => s.id !== session.id));
    showToast(`${session.device} נותק`);
  });

  return (
    <div className="devices" id="devices">
      <h3 className="devices-title">המכשירים המחוברים</h3>
      <LoadStatus of={sessions} />
      {sessions.data && (
        <ul className="devices-list">
          {sessions.data.map((session) => (
            <li key={session.id} className="devices-row">
              <span className="badge" aria-hidden="true">
                <Icon name={isPhone(session.device) ? 'phone' : 'laptop'} size={18} />
              </span>
              <span className="body">
                <span className="title">{session.device}</span>
                <span className="sub">
                  {session.current ? 'המכשיר הזה' : `בשימוש לאחרונה ${timeAgo(session.lastSeenAt)}`}
                </span>
              </span>
              {!session.current && (
                <button
                  type="button"
                  className="btn small ghost"
                  disabled={end.pending}
                  aria-label={`ניתוק ${session.device}`}
                  onClick={() => end.run(session)}
                >
                  ניתוק
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <ErrorMessage error={end.error} />
      <p className="muted hint">מכשיר שהתחבר לפני העדכון הזה לא מופיע כאן. התנתקות מכל המכשירים מנתקת גם אותו.</p>
    </div>
  );
}
