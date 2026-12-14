import { coupleApi } from '../../api/couple.api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import { useAutoRefresh } from '../../hooks/useAutoRefresh.js';
import { useShare } from '../../hooks/useShare.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import { formatDate } from '../../utils/dates.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import LoadStatus from '../../components/common/LoadStatus.jsx';
import Icon from '../../components/common/Icon.jsx';

/** While a code is waiting to be used, check often so the page flips as soon as the partner joins. */
const WAITING_REFRESH_MS = 5_000;

const CANCEL = {
  title: 'לבטל את ההזמנה?',
  body: 'הקוד ששלחת יפסיק לעבוד. אפשר ליצור חדש בכל רגע.',
  confirmLabel: 'לבטל את ההזמנה',
  cancelLabel: 'להשאיר',
  tone: 'danger',
};

/** The invitation that waits for the partner: one to create, or the one that was sent, also when coming back later. */
export default function InviteCode() {
  const { reloadSpaces } = useSpace();
  const confirm = useConfirm();
  const share = useShare();
  const loaded = useAsyncData(() => coupleApi.getInvite());
  const invite = loaded.data?.invite;

  const create = useSubmit(async () => {
    const created = await coupleApi.createInvite();
    loaded.setData(() => ({ invite: created }));
  });
  const cancel = useSubmit(async () => {
    await coupleApi.cancelInvite();
    loaded.setData(() => ({ invite: null }));
  });
  useAutoRefresh(reloadSpaces, { intervalMs: invite ? WAITING_REFRESH_MS : null });

  if (!loaded.data) return <LoadStatus of={loaded} title="ההזמנה לא נטענה" compact />;
  if (!invite) {
    return (
      <div className="stack">
        <p className="muted">שלחו לבן/בת הזוג קוד, וברגע שיצטרפו תראו שניכם את אותו יומן.</p>
        <ErrorMessage error={create.error} />
        <button type="button" className="btn block" disabled={create.pending} onClick={create.run}>
          {create.pending ? 'יוצר קוד...' : 'יצירת קוד הזמנה'}
        </button>
      </div>
    );
  }

  const send = () =>
    share(
      {
        title: 'היומן הזוגי שלנו',
        text: `הצטרפו ליומן הזוגי שלנו. הקוד: ${invite.code}`,
        url: `${window.location.origin}/couple?code=${invite.code}`,
      },
      'ההזמנה הועתקה',
    );
  return (
    <div className="stack">
      <div className="invite-code" dir="ltr">
        {invite.code}
      </div>
      <p className="muted">
        הקוד בתוקף עד {formatDate(new Date(invite.expiresAt), { day: 'numeric', month: 'long' })}, לפעם אחת. הדף יתעדכן
        לבד כשבן/בת הזוג יצטרפו.
      </p>
      <button type="button" className="btn block" onClick={send}>
        <Icon name="send" size={17} />
        שליחת ההזמנה
      </button>
      <ErrorMessage error={cancel.error} />
      <button
        type="button"
        className="link-btn"
        disabled={cancel.pending}
        onClick={async () => (await confirm(CANCEL)) && cancel.run()}
      >
        ביטול ההזמנה
      </button>
    </div>
  );
}
