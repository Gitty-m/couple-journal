import { activityApi } from '../../api/activity.api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';

const CLEAR = {
  title: 'לנקות את רשימת הצפיות?',
  body: 'הלייקים והסימניות נשארים. אי אפשר להחזיר את הרשימה.',
  confirmLabel: 'ניקוי',
  tone: 'danger',
};

/** Whether opening a memory is listed, for this account on every device; and emptying what was listed. */
export default function ViewsSetting({ canClear, onCleared }) {
  const { user, updateProfile } = useAuth();
  const confirm = useConfirm();
  const change = useSubmit((keepViews) => updateProfile({ keepViews }));
  const clear = useSubmit(async () => {
    await activityApi.clearViews();
    onCleared();
  });

  return (
    <div className="activity-views">
      <label className="check">
        <input
          type="checkbox"
          checked={user.keepViews}
          disabled={change.pending}
          onChange={(e) => change.run(e.target.checked)}
        />
        לשמור את החוויות שפתחתי
      </label>
      {canClear && (
        <button
          type="button"
          className="link-btn"
          disabled={clear.pending}
          onClick={async () => (await confirm(CLEAR)) && clear.run()}
        >
          ניקוי הרשימה
        </button>
      )}
      <ErrorMessage error={change.error || clear.error} />
    </div>
  );
}
