import { useSpace } from '../../context/SpaceContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';

/**
 * Moves a personal item into the couple journal, so the partner sees it too.
 * Renders nothing unless the user is paired and the item is still private.
 */
export default function ShareToCoupleButton({ item, api, onDone }) {
  const { coupleSpace } = useSpace();
  const share = useSubmit(async () => {
    await api.move(item.spaceId, item.id, coupleSpace.id);
    onDone('שותף ביומן הזוגי 💑');
  });

  if (!coupleSpace || !item.id || item.spaceId === coupleSpace.id) return null;

  return (
    <>
      <ErrorMessage error={share.error} />
      <button type="button" className="btn ghost block" disabled={share.pending} onClick={share.run}>
        💑 שיתוף ביומן הזוגי
      </button>
    </>
  );
}
