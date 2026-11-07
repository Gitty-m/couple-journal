import { formatDate, timeSince } from '../../utils/dates.js';

/** A fine gold rule with a small heart in the middle. */
function Ornament() {
  return (
    <svg className="hero-ornament" width="120" height="12" viewBox="0 0 120 12" aria-hidden="true">
      <path d="M0 6.5h48M72 6.5h48" stroke="currentColor" strokeWidth="1" />
      <path
        fill="currentColor"
        d="M60 11s-5-3.2-5-7.1C55 2.3 56.2 1 57.7 1c1 0 1.7.5 2.3 1.2C60.6 1.5 61.3 1 62.3 1 63.8 1 65 2.3 65 3.9 65 7.8 60 11 60 11z"
      />
    </svg>
  );
}

/** How long the couple has been together, as a dark card set like an invitation. */
export default function TogetherHero({ name, partnerName, since }) {
  const { years, months, days, totalDays } = timeSince(since);

  return (
    <section className="hero" aria-label="הזמן שלנו ביחד">
      <p className="hero-eyebrow">ביחד מאז {formatDate(since)}</p>
      <div className="hero-names">
        {name || 'אני'}
        <span className="amp">&</span>
        {partnerName || 'את/ה'}
      </div>
      <div className="hero-count">{totalDays.toLocaleString('he-IL')}</div>
      <div className="hero-unit">ימים ביחד</div>
      <Ornament />
      <dl className="hero-breakdown">
        <div>
          <dt>שנים</dt>
          <dd>{years}</dd>
        </div>
        <div>
          <dt>חודשים</dt>
          <dd>{months}</dd>
        </div>
        <div>
          <dt>ימים</dt>
          <dd>{days}</dd>
        </div>
      </dl>
    </section>
  );
}
