import { formatDate, formatWeekdayDate, relativeDayLabel } from '../../utils/dates.js';
import { milestoneLabel, milestonesFor } from '../../utils/milestones.js';
import Icon from '../../components/common/Icon.jsx';

const PAST_SHOWN = 4;

/** What's coming up for the couple, and the milestones behind them (newest first). `start`: YYYY-MM-DD. */
export default function Milestones({ start }) {
  const { next, past } = milestonesFor(start);
  return (
    <>
      <section>
        <h2 className="section-title">אבן הדרך הבאה</h2>
        <div className="row">
          <span className="badge g-rose">
            <Icon name="sparkles" size={21} />
          </span>
          <span className="body">
            <span className="title">{milestoneLabel(next)}</span>
            <span className="sub">{formatWeekdayDate(next.date)}</span>
          </span>
          <span className={next.daysLeft <= 1 ? 'days-pill soon' : 'days-pill'}>{relativeDayLabel(next.daysLeft)}</span>
        </div>
      </section>

      {past.length > 0 && (
        <section>
          <h2 className="section-title">הדרך שלנו</h2>
          <div className="list grouped">
            {past.slice(0, PAST_SHOWN).map((milestone) => (
              <div key={`${milestone.kind}-${milestone.value}`} className="row">
                <span className="badge">
                  <Icon name="heart" size={18} />
                </span>
                <span className="body">
                  <span className="title">{milestoneLabel(milestone)}</span>
                  <span className="sub">{formatDate(milestone.date)}</span>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
