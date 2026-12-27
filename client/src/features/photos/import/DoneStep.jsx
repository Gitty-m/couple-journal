import { Link } from 'react-router-dom';
import { countLabel } from '../../../utils/text.js';
import Icon from '../../../components/common/Icon.jsx';
import { addedLabel } from './addedLabel.js';

/** The journal was built. Moments may have been left out only when the couple was recognized. */
export default function DoneStep({ flow }) {
  const leftOut = flow.people.length > 0 && flow.couple.length > 0 ? flow.moments.length - flow.created : 0;
  return (
    <div className="card import-progress" role="status">
      <span className="empty-icon import-icon done">
        <Icon name="check" size={26} />
      </span>
      <h2>{addedLabel(flow.created)}</h2>
      {leftOut > 0 && (
        <p className="muted">{countLabel(leftOut, 'רגע אחד בלי אתכם לא נכנס', 'רגעים בלי אתכם לא נכנסו')}.</p>
      )}
      {flow.knownPhotoIds.length > 0 && (
        <p className="muted">
          {countLabel(
            flow.knownPhotoIds.length,
            'תמונה אחת כבר נמצאת ביומן, ולא נוספה שוב',
            'תמונות כבר נמצאות ביומן, ולא נוספו שוב',
          )}
          .
        </p>
      )}
      {flow.undatedPhotoIds.length > 0 && (
        <p className="muted">
          {countLabel(
            flow.undatedPhotoIds.length,
            'תמונה אחת בלי תאריך צילום לא נכנסה',
            'תמונות בלי תאריך צילום לא נכנסו',
          )}{' '}
          (למשל מוואטסאפ או צילום מסך). אפשר להוסיף אותן לחוויה בעצמכם.
        </p>
      )}
      {flow.unopened.length > 0 && (
        <p className="muted">
          {countLabel(flow.unopened.length, 'תמונה אחת לא נפתחה', 'תמונות לא נפתחו')} (למשל HEIC במחשב):{' '}
          <bdi>{flow.unopened.slice(0, 5).join(', ')}</bdi>.
        </p>
      )}
      <Link to="/memories" className="btn block">
        לראות ביומן
      </Link>
      <button type="button" className="btn ghost block" onClick={flow.reset}>
        לייבא עוד תמונות
      </button>
    </div>
  );
}
