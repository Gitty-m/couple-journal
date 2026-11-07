import { useState } from 'react';
import { coupleApi } from '../../api/couple.api.js';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useAutoRefresh } from '../../hooks/useAutoRefresh.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import Icon from '../../components/common/Icon.jsx';

/** While a code is waiting to be used, check often so the page flips as soon as the partner joins. */
const WAITING_REFRESH_MS = 5_000;

export default function InviteCode() {
  const { reloadSpaces } = useSpace();
  const showToast = useToast();
  const [invite, setInvite] = useState(null);

  const create = useSubmit(async () => setInvite(await coupleApi.createInvite()));
  useAutoRefresh(reloadSpaces, { intervalMs: invite ? WAITING_REFRESH_MS : null });

  const send = async () => {
    const url = `${window.location.origin}/couple?code=${invite.code}`;
    const text = `הצטרפו ליומן הזוגי שלנו. הקוד: ${invite.code}`;
    if (navigator.share) {
      await navigator.share({ title: 'היומן הזוגי שלנו', text, url }).catch(() => {});
    } else {
      await navigator.clipboard?.writeText(`${text}\n${url}`);
      showToast('ההזמנה הועתקה');
    }
  };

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

  return (
    <div className="stack">
      <div className="invite-code" dir="ltr">
        {invite.code}
      </div>
      <p className="muted">הקוד בתוקף לשבוע. הדף יתעדכן לבד כשבן/בת הזוג יצטרפו.</p>
      <button type="button" className="btn block" onClick={send}>
        <Icon name="send" size={17} />
        שליחת ההזמנה
      </button>
    </div>
  );
}
