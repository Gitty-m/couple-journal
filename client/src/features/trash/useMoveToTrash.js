import { trashApi } from '../../api/trash.api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import { TRASH_DAYS } from '../../constants/limits.js';

/**
 * Deleting an item from its form: asks, moves it to the trash, and tells `onDone` how to bring it back.
 * `kind` is 'memories' or 'events', `remove` deletes it, `sharedWarning` is added to the question when it's also in the
 * couple's journal, `seriesWarning` whenever there is one, and `message` is what is said once it's done.
 */
export function useMoveToTrash({ kind, item, remove, sharedWarning, seriesWarning = '', message, onDone }) {
  const confirm = useConfirm();
  const { isPrivate, isSharedItem } = useSpace();
  const { run, pending, error } = useSubmit(async () => {
    await remove();
    onDone(message, () => trashApi.restore(kind, item));
  });

  const ask = async () => {
    const yes = await confirm({
      title: 'להעביר לסל המחזור?',
      // From the personal journal it's easy to miss that a shared item is the partner's too.
      body: `${isPrivate && isSharedItem(item) ? `${sharedWarning} ` : ''}${seriesWarning}אפשר לשחזר במשך ${TRASH_DAYS} יום.`,
      confirmLabel: 'מחיקה',
      tone: 'danger',
    });
    if (yes) run();
  };

  return { ask, pending, error };
}
