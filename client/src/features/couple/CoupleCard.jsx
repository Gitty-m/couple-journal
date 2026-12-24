import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { formatDate, timeSince } from '../../utils/dates.js';
import Icon from '../../components/common/Icon.jsx';

/** The two of them, and how long they've been together. */
export default function CoupleCard() {
  const { user } = useAuth();
  const { partner, relationshipStart } = useSpace();

  return (
    <section className="card couple-card">
      <h2 className="couple-names">
        <span>{user.name || 'אני'}</span>
        <span className="heartbeat" aria-label="ו" role="img">
          <Icon name="heart" size={26} filled />
        </span>
        <span>{partner?.name || 'בן/בת הזוג'}</span>
      </h2>
      {relationshipStart ? (
        <>
          <p className="muted">ביחד מאז {formatDate(relationshipStart)}</p>
          <TimeTogether {...timeSince(relationshipStart)} />
          <Link to="/settings/account" className="link-btn">
            עריכת השמות והתאריך
          </Link>
        </>
      ) : (
        <Link to="/settings/account" className="link-btn">
          מתי הכול התחיל?
        </Link>
      )}
    </section>
  );
}

function TimeTogether({ years, months, days, totalDays }) {
  const parts = [
    [years, 'שנה', 'שנים'],
    [months, 'חודש', 'חודשים'],
    [days, 'יום', 'ימים'],
  ];
  return (
    <>
      <dl className="couple-time">
        {parts.map(([count, one, many]) => (
          <div key={many}>
            <dt>{count === 1 ? one : many}</dt>
            <dd>{count}</dd>
          </div>
        ))}
      </dl>
      {/* Until the first month is over, the days above say it already */}
      {(years > 0 || months > 0) && <p className="muted">{totalDays.toLocaleString('he-IL')} ימים בסך הכול</p>}
    </>
  );
}
