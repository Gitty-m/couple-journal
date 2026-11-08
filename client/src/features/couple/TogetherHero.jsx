import { formatDate, timeSince } from '../../utils/dates.js';
import Icon from '../../components/common/Icon.jsx';

/** How long the couple has been together: a big count on their latest photo (`photo`, a URL), or on soft light. */
export default function TogetherHero({ name, partnerName, since, photo }) {
  const { years, months, days, totalDays } = timeSince(since);

  return (
    <section className={photo ? 'hero has-photo' : 'hero'} aria-label="הזמן שלנו ביחד">
      {photo && <img className="hero-photo" src={photo} alt="" />}
      <div className="hero-content">
        <p className="hero-eyebrow">
          <Icon name="heart" size={14} filled />
          ביחד מאז {formatDate(since)}
        </p>
        <div className="hero-names">
          {name || 'אני'}
          <span className="amp">&</span>
          {partnerName || 'את/ה'}
        </div>
        <div className="hero-count">
          <strong>{totalDays.toLocaleString('he-IL')}</strong>
          <small>ימים ביחד</small>
        </div>
        <ul className="hero-chips">
          <li>
            <b>{years}</b>שנים
          </li>
          <li>
            <b>{months}</b>חודשים
          </li>
          <li>
            <b>{days}</b>ימים
          </li>
        </ul>
      </div>
    </section>
  );
}
