import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';

/**
 * Moves an item between its writer's own journal and the couple's: a personal one is shared, and a shared one goes back
 * to whoever wrote it (`onTakenBack`, before `onDone`). Either can be undone from the message that says it's done.
 * With `unsaved` changes in the form it waits, so they aren't left behind without a word. Nothing unless paired.
 */
export default function ShareToCoupleButton({ item, api, unsaved = false, onDone, onTakenBack }) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const { personalSpace, coupleSpace, partner, isSharedItem } = useSpace();
  const isShared = isSharedItem(item);
  const target = isShared ? personalSpace : coupleSpace;
  const who = partner?.name || 'בן/בת הזוג';

  const move = useSubmit(async () => {
    const from = item.spaceId;
    await api.move(from, item.id, target.id);
    if (isShared) onTakenBack?.();
    onDone(
      isShared ? 'חזר ליומן שלך, ורק לך' : 'שותף ביומן הזוגי',
      () => api.move(target.id, item.id, from),
      isShared ? 'שותף שוב' : 'השיתוף בוטל',
    );
  });
  const ask = async () => {
    const yes = await confirm({
      title: 'להחזיר ליומן שלך בלבד?',
      body: `מעכשיו רק היומן שלך יראה את זה, ולא ${who}. אפשר לשתף שוב בכל רגע.`,
      confirmLabel: 'להחזיר אליי',
    });
    if (yes) move.run();
  };

  if (!coupleSpace || !item.id) return null;
  if (isShared && item.createdBy !== user.id) return null; // Only its writer may take it out

  return (
    <>
      <ErrorMessage error={move.error} />
      <button
        type="button"
        className="btn ghost block"
        disabled={move.pending || unsaved}
        onClick={isShared ? ask : move.run}
      >
        {isShared ? 'להחזיר ליומן שלי בלבד' : 'שיתוף ביומן הזוגי'}
      </button>
      {unsaved && <p className="muted hint">קודם שומרים את השינויים, ואז אפשר {isShared ? 'להחזיר' : 'לשתף'}.</p>}
    </>
  );
}
