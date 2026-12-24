import { Link } from 'react-router-dom';
import { coupleApi } from '../../api/couple.api.js';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import { formatDate } from '../../utils/dates.js';
import Icon from '../../components/common/Icon.jsx';

const NOTICE_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Tells what happened to the shared journal: it was disconnected (by whom, and until when a copy can be downloaded),
 * or the partner deleted their account and it stayed here. Shown for 30 days.
 */
export default function LeavingNotice() {
  const { coupleSpace } = useSpace();
  const ended = useAsyncData(() => coupleApi.ended(), []).data?.spaces ?? [];
  const leftAt = coupleSpace?.memberLeftAt;
  const partnerLeft = leftAt && Date.now() - new Date(leftAt) < NOTICE_MS;
  if (!ended.length && !partnerLeft) return null;

  return (
    <div className="stack">
      {ended.map((space) => (
        <div className="banner" key={space.id} role="status">
          <Icon name="alert" size={20} />
          <span>
            {space.endedByMe ? 'ניתקת' : `${space.endedByName || 'בן/בת הזוג'} ניתק/ה`} את היומן המשותף ב־
            {formatDate(new Date(space.endedAt))}. עד {formatDate(new Date(space.copyUntil))} אפשר{' '}
            <Link to="/settings/data#export">להוריד עותק שלו בהגדרות</Link>.
            {space.memberLeftAt && !space.endedByMe && ' מאז בן/בת הזוג גם מחק/ה את החשבון.'}
          </span>
        </div>
      ))}
      {partnerLeft && (
        <div className="banner" role="status">
          <Icon name="alert" size={20} />
          <span>
            בן/בת הזוג מחק/ה את החשבון ב־{formatDate(new Date(leftAt))}. היומן המשותף נשאר אצלך, עם כל מה ששניכם כתבתם
            בו.
          </span>
        </div>
      )}
    </div>
  );
}
