import { useNavigate } from 'react-router-dom';
import { memoriesApi } from '../../api/memories.api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import Settling from '../home/Settling.jsx';
import { ownStore } from '../../utils/ownStore.js';
import Icon from '../../components/common/Icon.jsx';

const SEEN = 'earlier-mine-seen';

/**
 * On the couple journal's home, once: what I wrote alone before we were connected stayed in my own journal, and how
 * to share any of it here. Nothing when there's nothing of mine from before.
 */
export default function EarlierMineNotice() {
  const { user } = useAuth();
  const { coupleSpace, personalSpace, isPrivate, setMode } = useSpace();
  const navigate = useNavigate();
  const key = `${SEEN}:${coupleSpace?.id}`;
  const shown = coupleSpace && personalSpace && !isPrivate && !ownStore.read(user.id, key);
  const loaded = useAsyncData(
    () => (shown ? memoriesApi.list(personalSpace.id) : Promise.resolve([])),
    [shown, personalSpace?.id, coupleSpace?.id],
  );
  const earlier = (loaded.data ?? []).filter(
    (m) => m.spaceId === personalSpace?.id && new Date(m.createdAt) < new Date(coupleSpace?.createdAt),
  );
  if (!shown || earlier.length === 0) return <Settling of={loaded} />;

  const dismiss = () => {
    ownStore.write(user.id, key, true);
    loaded.setData(() => []);
  };
  return (
    <div className="banner" role="status">
      <Icon name="lock" size={20} />
      <span>
        {earlier.length === 1
          ? 'חוויה אחת שכתבת לפני החיבור נשארה ביומן האישי שלך, והיא מוצגת רק לך. כדי לשתף אותה כאן,'
          : `${earlier.length} חוויות שכתבת לפני החיבור נשארו ביומן האישי שלך, והן מוצגות רק לך. כדי לשתף אחת מהן כאן,`}{' '}
        פותחים אותה, בוחרים &quot;עריכה&quot; ואז &quot;שיתוף ביומן הזוגי&quot;.{' '}
        <button
          type="button"
          className="link-btn"
          onClick={() => {
            dismiss();
            setMode('personal');
            navigate('/memories');
          }}
        >
          לחוויות שלי
        </button>{' '}
        <button type="button" className="link-btn" onClick={dismiss}>
          הבנתי
        </button>
      </span>
    </div>
  );
}
