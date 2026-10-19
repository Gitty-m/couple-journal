import { timeSince } from '../../utils/dates.js';

export default function TogetherHero({ name, partnerName, since }) {
  const { years, months, days, totalDays } = timeSince(since);

  return (
    <section className="card hero" aria-label="הזמן שלנו ביחד">
      <div className="names">
        {name || 'אני'} <span className="heart-beat">❤</span> {partnerName || 'את/ה'}
      </div>
      <div className="big">{totalDays.toLocaleString('he-IL')}</div>
      <div className="unit">ימים ביחד</div>
      <div className="breakdown">
        <div><b>{years}</b><span>שנים</span></div>
        <div><b>{months}</b><span>חודשים</span></div>
        <div><b>{days}</b><span>ימים</span></div>
      </div>
    </section>
  );
}
