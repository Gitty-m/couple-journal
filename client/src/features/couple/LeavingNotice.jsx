import { Link } from 'react-router-dom';
import { coupleApi } from '../../api/couple.api.js';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import Settling from '../home/Settling.jsx';
import { formatDate } from '../../utils/dates.js';
import Icon from '../../components/common/Icon.jsx';

const NOTICE_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Tells what happened to the shared journal: it was disconnected (by whom, and until when a copy can be downloaded),
 * or the partner deleted their account and it stayed here. Shown for 30 days.
 */
export default function LeavingNotice() {
  const { coupleSpace } = useSpace();
  const loaded = useAsyncData(() => coupleApi.ended(), []);
  const ended = loaded.data?.spaces ?? [];
  const leftAt = coupleSpace?.memberLeftAt;
  const partnerLeft = leftAt && Date.now() - new Date(leftAt) < NOTICE_MS;
  if (!ended.length && !partnerLeft) return <Settling of={loaded} />;

  return (
    <div className="stack">
      {ended.map((space) => (
        <div className="banner" key={space.id} role="status">
          <Icon name="alert" size={20} />
          <span>
            {space.endedByMe
              ? 'ניתקת את היומן המשותף'
              : `היומן המשותף נותק על ידי ${space.endedByName || 'בן/בת הזוג'}`}{' '}
            ב־
            {formatDate(new Date(space.endedAt))}. עד {formatDate(new Date(space.copyUntil))} אפשר{' '}
            <Link to="/settings/data#export">להוריד עותק שלו בהגדרות</Link>.
            {space.memberLeftAt && !space.endedByMe && ' מאז גם החשבון של בן/בת הזוג נמחק.'}
          </span>
        </div>
      ))}
      {partnerLeft && (
        <div className="banner" role="status">
          <Icon name="alert" size={20} />
          <span>
            החשבון של בן/בת הזוג נמחק ב־{formatDate(new Date(leftAt))}. היומן המשותף נשאר אצלך, עם כל מה ששניכם כתבתם
            בו.
          </span>
        </div>
      )}
    </div>
  );
}
